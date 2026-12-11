import 'dotenv/config';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import { GoogleGenAI, Type } from '@google/genai';
import WebSocket, { WebSocketServer } from 'ws';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const EXPENSE_CATEGORIES = [
  'Keperluan Rumah Tangga',
  'Angsuran Rumah',
  'Kasih Orang Tua',
  'Dana Liburan',
  'Listrik',
  'Tagihan Internet',
  'BBM',
  'Tiket Kereta',
  'Parkir Stasiun',
] as const;

const INCOME_CATEGORIES = [
  'Gaji Bulanan',
  'Usaha & Sampingan',
  'Bonus & Tunjangan',
  'Investasi & Dividen',
  'Sumber Dana Lainnya',
] as const;

const ALLOWED_IMAGE_MIME = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
]);

const ALLOWED_AUDIO_MIME = new Set([
  'audio/webm',
  'audio/mp4',
  'audio/mpeg',
  'audio/mp3',
  'audio/ogg',
  'audio/wav',
]);

function normalizeAudioMime(rawMime: string): string {
  const base = rawMime.split(';')[0].trim().toLowerCase();
  if (base === 'audio/mp3') return 'audio/mpeg';
  return base;
}

function sanitizeAiTags(tags: unknown): string[] {
  if (!Array.isArray(tags)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of tags) {
    if (typeof item !== 'string') continue;
    const norm = item
      .trim()
      .toLowerCase()
      .replace(/^#+/, '')
      .replace(/[^a-z0-9\-_]/g, '')
      .slice(0, 30);
    if (norm && !seen.has(norm)) {
      seen.add(norm);
      out.push(norm);
    }
    if (out.length >= 6) break;
  }
  return out;
}

interface FirebaseConfigFile {
  apiKey?: string;
  projectId?: string;
}

function loadFirebaseConfig(): FirebaseConfigFile {
  try {
    const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
    if (fs.existsSync(configPath)) {
      return JSON.parse(fs.readFileSync(configPath, 'utf-8')) as FirebaseConfigFile;
    }
  } catch {
    // ignore config load error
  }
  return {};
}

const firebaseConfig = loadFirebaseConfig();

// Sliding-window rate limiter store (in-memory, bounded cleanup)
interface RateBucket {
  count: number;
  resetAt: number;
}

const rateBuckets = new Map<string, RateBucket>();

function checkRateLimit(key: string, maxRequests: number, windowMs: number): {
  allowed: boolean;
  retryAfterSec: number;
} {
  const now = Date.now();
  if (rateBuckets.size > 2000) {
    for (const [k, v] of rateBuckets.entries()) {
      if (v.resetAt <= now) rateBuckets.delete(k);
    }
  }
  const existing = rateBuckets.get(key);
  if (!existing || existing.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (existing.count >= maxRequests) {
    const retryAfterSec = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
    return { allowed: false, retryAfterSec };
  }
  existing.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim().slice(0, 64);
  }
  return (req.ip || req.socket.remoteAddress || 'unknown').slice(0, 64);
}

function createApiRateLimitMiddleware(scope: string, maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = getClientIp(req);
    const result = checkRateLimit(`${scope}:ip:${ip}`, maxRequests, windowMs);
    if (!result.allowed) {
      res.setHeader('Retry-After', String(result.retryAfterSec));
      res.status(429).json({
        error: `Terlalu banyak permintaan ke server. Silakan tunggu ${result.retryAfterSec} detik lalu coba lagi.`,
      });
      return;
    }
    next();
  };
}

function hasValidImageMagicBytes(base64Data: string, mime: string): boolean {
  try {
    const head = Buffer.from(base64Data.slice(0, 48), 'base64');
    if (head.length < 4) return false;
    if (mime === 'image/jpeg') {
      return head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    }
    if (mime === 'image/png') {
      return head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
    }
    if (mime === 'image/gif') {
      return (
        head[0] === 0x47 &&
        head[1] === 0x49 &&
        head[2] === 0x46 &&
        head[3] === 0x38
      );
    }
    if (mime === 'image/webp') {
      return (
        head.length >= 12 &&
        head.subarray(0, 4).toString('ascii') === 'RIFF' &&
        head.subarray(8, 12).toString('ascii') === 'WEBP'
      );
    }
    return false;
  } catch {
    return false;
  }
}

async function verifyFirebaseIdToken(
  authHeader: string | undefined,
): Promise<{ uid: string; emailVerified: boolean } | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length > 8192 || /\s/.test(idToken)) {
    return null;
  }

  if (!firebaseConfig.apiKey) {
    return null;
  }

  try {
    const res = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseConfig.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
        signal: AbortSignal.timeout(6000),
      },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as {
      users?: Array<{ localId?: string; emailVerified?: boolean; disabled?: boolean }>;
    };
    const userRecord = data.users?.[0];
    if (!userRecord?.localId || userRecord.disabled) {
      return null;
    }
    return {
      uid: userRecord.localId,
      emailVerified: Boolean(userRecord.emailVerified),
    };
  } catch {
    return null;
  }
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Security headers compatible with iframe preview & Google Sign-In popup
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader(
      'Permissions-Policy',
      'geolocation=(), camera=(self), microphone=(self), payment=(), usb=()',
    );
    res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin-allow-popups');
    next();
  });

  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
    res.setHeader('Pragma', 'no-cache');
    next();
  });

  app.use('/api', createApiRateLimitMiddleware('api_global', 90, 60_000));
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/free-movies', async (req, res) => {
    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authUser || !authUser.emailVerified) {
      res.status(401).json({
        error: 'Sesi login atau verifikasi email tidak valid. Silakan masuk ulang terlebih dahulu.',
      });
      return;
    }

    const userLimit = checkRateLimit(`free_movies:uid:${authUser.uid}`, 30, 60_000);
    if (!userLimit.allowed) {
      res.setHeader('Retry-After', String(userLimit.retryAfterSec));
      res.status(429).json({
        error: `Batas pencarian katalog tercapai sementara. Coba lagi dalam ${userLimit.retryAfterSec} detik.`,
      });
      return;
    }

    const COLLECTION_ALLOWLIST: Record<string, string> = {
      all: '(collection:feature_films OR collection:animationandcartoons)',
      feature_films: 'collection:feature_films',
      animationandcartoons: 'collection:animationandcartoons',
      comedy_films: 'collection:comedy_films',
      SciFi_Horror: 'collection:SciFi_Horror',
      classic_tv: 'collection:classic_tv',
    };

    const rawCollection = typeof req.query.collection === 'string' ? req.query.collection : 'all';
    const collectionExpr = COLLECTION_ALLOWLIST[rawCollection] || COLLECTION_ALLOWLIST.all;

    const rawSearch = typeof req.query.q === 'string' ? req.query.q : '';
    const safeSearch = rawSearch.replace(/[^\p{L}\p{N}\s-]/gu, ' ').trim().slice(0, 60);

    const queryParts = ['mediatype:movies', collectionExpr];
    if (safeSearch) {
      queryParts.push(`(title:(${safeSearch}) OR subject:(${safeSearch}))`);
    }

    const params = new URLSearchParams({
      q: queryParts.join(' AND '),
      output: 'json',
      rows: '18',
      page: '1',
    });
    params.append('fl[]', 'identifier');
    params.append('fl[]', 'title');
    params.append('fl[]', 'year');
    params.append('fl[]', 'description');
    params.append('fl[]', 'creator');
    params.append('sort[]', 'downloads desc');

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10_000);

    try {
      const apiRes = await fetch(`https://archive.org/advancedsearch.php?${params.toString()}`, {
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          'User-Agent': 'kas-keluarga-app/1.0',
        },
      });
      if (!apiRes.ok) {
        throw new Error(`Archive API status ${apiRes.status}`);
      }
      const payload = (await apiRes.json()) as {
        response?: {
          docs?: Array<{
            identifier?: string;
            title?: string | string[];
            year?: string | number;
            description?: string | string[];
            creator?: string | string[];
          }>;
        };
      };

      const docs = Array.isArray(payload.response?.docs) ? payload.response.docs : [];
      const items = docs
        .filter((d) => typeof d.identifier === 'string' && /^[A-Za-z0-9._-]+$/.test(d.identifier))
        .map((d) => {
          const id = d.identifier as string;
          const rawTitle = Array.isArray(d.title) ? d.title[0] : d.title;
          const rawDesc = Array.isArray(d.description) ? d.description[0] : d.description;
          const rawCreator = Array.isArray(d.creator) ? d.creator[0] : d.creator;
          const yearStr = d.year ? ` (${String(d.year).slice(0, 4)})` : '';
          const cleanDesc = String(rawDesc || '')
            .replace(/<[^>]+>/g, ' ')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 140);

          return {
            id: `ia-${id}`,
            title: `${String(rawTitle || id).slice(0, 90)}${yearStr}`,
            provider: String(rawCreator || 'Internet Archive').slice(0, 45),
            category: rawCollection === 'animationandcartoons' ? 'edukasi_anak' : 'film_gratis',
            region: 'Domain Publik',
            url: `https://archive.org/details/${encodeURIComponent(id)}`,
            embedUrl: `https://archive.org/embed/${encodeURIComponent(id)}`,
            description:
              cleanDesc ||
              'Film / tontonan domain publik gratis yang dapat langsung diputar di pemutar internal aplikasi.',
          };
        });

      res.json({ items });
    } catch {
      res.status(502).json({
        error: 'Gagal mengambil katalog film gratis dari Internet Archive. Coba lagi sebentar.',
      });
    } finally {
      clearTimeout(timeoutId);
    }
  });

  app.post('/api/scan-receipt', async (req, res) => {
    if (!req.is('application/json')) {
      res.status(415).json({ error: 'Format permintaan harus berupa JSON.' });
      return;
    }

    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authUser || !authUser.emailVerified) {
      res.status(401).json({
        error: 'Sesi login tidak valid. Silakan masuk ulang dengan akun Google terlebih dahulu.',
      });
      return;
    }

    const userLimit = checkRateLimit(`ai_uid:${authUser.uid}`, 20, 60_000);
    if (!userLimit.allowed) {
      res.setHeader('Retry-After', String(userLimit.retryAfterSec));
      res.status(429).json({
        error: `Terlalu banyak permintaan AI dalam 1 menit. Tunggu ${userLimit.retryAfterSec} detik.`,
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error:
          'Layanan pemindaian AI belum aktif karena GEMINI_API_KEY belum tersedia di Settings > Secrets.',
      });
      return;
    }

    const body = req.body as { imageBase64?: unknown; mimeType?: unknown };
    const rawBase64 = typeof body?.imageBase64 === 'string' ? body.imageBase64.trim() : '';
    const rawMime = typeof body?.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : '';

    if (!rawBase64 || rawBase64.length > 9_500_000) {
      res.status(400).json({ error: 'Ukuran gambar terlalu besar atau file gambar kosong.' });
      return;
    }

    const normalizedMime = rawMime === 'image/jpg' ? 'image/jpeg' : rawMime;
    if (!ALLOWED_IMAGE_MIME.has(normalizedMime)) {
      res.status(400).json({
        error: 'Format gambar harus JPG, PNG, WEBP, atau GIF.',
      });
      return;
    }

    const cleanBase64 = rawBase64.replace(/^data:[^;]+;base64,/, '');
    if (!/^[A-Za-z0-9+/=]+$/.test(cleanBase64) || !hasValidImageMagicBytes(cleanBase64, normalizedMime)) {
      res.status(400).json({ error: 'File gambar tidak valid atau rusak.' });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const prompt = [
        'Analisis gambar struk belanja, tagihan, transfer bank, atau screenshot checkout marketplace (seperti Shopee, Tokopedia, TikTok Shop, Lazada, Alfamart, Indomaret, PLN, KAI) berikut ini.',
        'Ekstrak informasi transaksi dalam Bahasa Indonesia.',
        `Untuk pengeluaran, pilih kategori yang paling sesuai dari daftar tepat ini: ${EXPENSE_CATEGORIES.join(', ')}.`,
        `Untuk pemasukan (misalnya bukti transfer masuk atau pencairan dana penjualan toko), pilih kategori dari daftar tepat ini: ${INCOME_CATEGORIES.join(', ')}.`,
        'Tentukan juga subCategory singkat (misal: "Belanja Dapur & Sembako", "Kebutuhan Anak & Susu", "Makan Luar & Jajan", "Token Listrik Prabayar") dan maksimal 4 tag singkat huruf kecil tanpa spasi (misal: ["harian", "promo"]).',
        'Jika struk memiliki rincian barang, ekstrak daftar barang ke array items (maksimal 8 item utama dengan nama, qty singkat opsional, dan harga satuan/total angka bulat).',
        'Nominal harus berupa angka bulat Rupiah (tanpa titik/koma). Jika tanggal terbaca, format YYYY-MM-DD; jika tidak terbaca, kembalikan string kosong "".',
        'Deskripsi singkat maksimal 100 karakter mencantumkan nama toko/marketplace dan barang/keperluan utama.',
      ].join(' ');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: normalizedMime,
                data: cleanBase64,
              },
            },
            { text: prompt },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              type: {
                type: Type.STRING,
                description: 'Must be "expense" or "income".',
              },
              category: {
                type: Type.STRING,
                description: 'Best matching category from the provided list.',
              },
              subCategory: {
                type: Type.STRING,
                description: 'Short Indonesian sub-category label.',
              },
              tags: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Up to 4 lowercase short tags without spaces or #.',
              },
              amount: {
                type: Type.INTEGER,
                description: 'Total transaction amount in Indonesian Rupiah.',
              },
              transactionDate: {
                type: Type.STRING,
                description: 'Date in YYYY-MM-DD format or empty string if unavailable.',
              },
              merchant: {
                type: Type.STRING,
                description: 'Store, marketplace, or sender name.',
              },
              description: {
                type: Type.STRING,
                description: 'Short Indonesian summary of the transaction.',
              },
              confidenceNote: {
                type: Type.STRING,
                description: 'Brief note in Indonesian on what was read from the image.',
              },
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    qty: { type: Type.STRING },
                    price: { type: Type.INTEGER },
                  },
                  required: ['name'],
                },
              },
            },
            required: ['type', 'category', 'amount', 'transactionDate', 'merchant', 'description'],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as {
        type?: string;
        category?: string;
        subCategory?: string;
        tags?: unknown;
        amount?: number;
        transactionDate?: string;
        merchant?: string;
        description?: string;
        confidenceNote?: string;
        items?: Array<{ name?: string; qty?: string; price?: number }>;
      };

      const txType = parsed.type === 'income' ? 'income' : 'expense';
      const validCats: readonly string[] =
        txType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
      const matchedCategory = validCats.includes(parsed.category || '')
        ? (parsed.category as string)
        : validCats[0];

      const safeAmount = Math.max(0, Math.min(100_000_000_000, Math.round(Number(parsed.amount) || 0)));
      const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(parsed.transactionDate || '')
        ? (parsed.transactionDate as string)
        : '';
      const safeItems = Array.isArray(parsed.items)
        ? parsed.items
            .slice(0, 8)
            .map((it) => ({
              name: String(it?.name || '').trim().slice(0, 60),
              qty: typeof it?.qty === 'string' ? it.qty.trim().slice(0, 20) : '',
              price:
                typeof it?.price === 'number' && Number.isFinite(it.price) && it.price > 0
                  ? Math.min(100_000_000_000, Math.round(it.price))
                  : undefined,
            }))
            .filter((it) => it.name.length > 0)
        : [];

      res.json({
        type: txType,
        category: matchedCategory,
        subCategory: String(parsed.subCategory || '').trim().slice(0, 60),
        tags: sanitizeAiTags(parsed.tags),
        amount: safeAmount,
        transactionDate: safeDate,
        merchant: String(parsed.merchant || '').slice(0, 60),
        description: String(parsed.description || matchedCategory).slice(0, 140),
        confidenceNote: String(parsed.confidenceNote || '').slice(0, 160),
        items: safeItems,
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : '';
      if (msg.includes('API_KEY_INVALID') || msg.includes('PERMISSION_DENIED')) {
        res.status(403).json({
          error:
            'Kunci Gemini API belum valid atau belum dikonfigurasi. Periksa Settings > Secrets.',
        });
        return;
      }
      if (msg.includes('RESOURCE_EXHAUSTED')) {
        res.status(429).json({
          error: 'Batas permintaan pemindaian AI tercapai sementara. Coba lagi sebentar.',
        });
        return;
      }
      res.status(500).json({
        error: 'Gagal membaca struk atau screenshot dengan AI. Pastikan gambar cukup jelas.',
      });
    }
  });

  app.post('/api/smart-parse', async (req, res) => {
    if (!req.is('application/json')) {
      res.status(415).json({ error: 'Format permintaan harus berupa JSON.' });
      return;
    }

    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authUser || !authUser.emailVerified) {
      res.status(401).json({
        error: 'Sesi login tidak valid. Silakan masuk ulang terlebih dahulu.',
      });
      return;
    }

    const userLimit = checkRateLimit(`ai_uid:${authUser.uid}`, 20, 60_000);
    if (!userLimit.allowed) {
      res.setHeader('Retry-After', String(userLimit.retryAfterSec));
      res.status(429).json({
        error: `Terlalu banyak permintaan AI dalam 1 menit. Tunggu ${userLimit.retryAfterSec} detik.`,
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: 'Layanan AI belum aktif karena GEMINI_API_KEY belum tersedia.',
      });
      return;
    }

    const body = req.body as {
      text?: unknown;
      todayDate?: unknown;
      sourceNames?: unknown;
      memberNames?: unknown;
    };
    const rawText = typeof body?.text === 'string' ? body.text.trim() : '';
    if (!rawText || rawText.length > 400) {
      res.status(400).json({
        error: 'Masukkan kalimat transaksi singkat antara 1 hingga 400 karakter.',
      });
      return;
    }

    const todayDate =
      typeof body?.todayDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.todayDate)
        ? body.todayDate
        : new Date().toISOString().slice(0, 10);
    const sourceNames = Array.isArray(body?.sourceNames)
      ? body.sourceNames
          .filter((s): s is string => typeof s === 'string')
          .map((s) => s.replace(/[\r\n"`]/g, ' ').trim().slice(0, 50))
          .slice(0, 30)
      : [];
    const memberNames = Array.isArray(body?.memberNames)
      ? body.memberNames
          .filter((m): m is string => typeof m === 'string')
          .map((m) => m.replace(/[\r\n"`]/g, ' ').trim().slice(0, 40))
          .slice(0, 20)
      : ['Ayah', 'Ibu', 'Bersama'];

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const sanitizedInput = rawText.replace(/[\r\n`]/g, ' ');
      const prompt = [
        `Tanggal hari ini: ${todayDate}.`,
        `Ubah kalimat transaksi keluarga berbahasa Indonesia berikut menjadi JSON terstruktur: "${sanitizedInput}".`,
        'Pahami singkatan angka Indonesia seperti "rb"/"ribu" (x1.000), "jt"/"juta" (x1.000.000), "k" (x1.000).',
        `Jika pengeluaran, pilih kategori tepat dari: ${EXPENSE_CATEGORIES.join(', ')}.`,
        `Jika pemasukan, pilih kategori tepat dari: ${INCOME_CATEGORIES.join(', ')}.`,
        'Berikan juga subCategory singkat yang relevan (atau "" jika tidak spesifik) serta maksimal 4 tag singkat huruf kecil tanpa spasi/#.',
        sourceNames.length > 0
          ? `Cocokkan nama sumber dana paling dekat dari daftar ini jika disebut (atau string kosong ""): ${sourceNames.join(', ')}.`
          : 'Jika sumber dana disebut, tulis namanya; jika tidak, string kosong "".',
        `Cocokkan anggota pencatat paling dekat dari: ${memberNames.join(', ')} (default "Bersama").`,
        'Jika tanggal disebut (mis. "kemarin", "tanggal 5"), ubah menjadi YYYY-MM-DD relatif terhadap tanggal hari ini; jika tidak disebut, gunakan tanggal hari ini.',
      ].join(' ');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              type: { type: Type.STRING, description: '"expense" or "income"' },
              category: { type: Type.STRING },
              subCategory: { type: Type.STRING },
              tags: { type: Type.ARRAY, items: { type: Type.STRING } },
              amount: { type: Type.INTEGER },
              transactionDate: { type: Type.STRING },
              fundingSourceName: { type: Type.STRING },
              memberName: { type: Type.STRING },
              description: { type: Type.STRING },
            },
            required: [
              'type',
              'category',
              'amount',
              'transactionDate',
              'fundingSourceName',
              'memberName',
              'description',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        type?: string;
        category?: string;
        subCategory?: string;
        tags?: unknown;
        amount?: number;
        transactionDate?: string;
        fundingSourceName?: string;
        memberName?: string;
        description?: string;
      };

      const txType = parsed.type === 'income' ? 'income' : 'expense';
      const validCats: readonly string[] =
        txType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
      const matchedCategory = validCats.includes(parsed.category || '')
        ? (parsed.category as string)
        : validCats[0];

      const safeAmount = Math.max(0, Math.min(100_000_000_000, Math.round(Number(parsed.amount) || 0)));
      const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(parsed.transactionDate || '')
        ? (parsed.transactionDate as string)
        : todayDate;

      res.json({
        type: txType,
        category: matchedCategory,
        subCategory: String(parsed.subCategory || '').trim().slice(0, 60),
        tags: sanitizeAiTags(parsed.tags),
        amount: safeAmount,
        transactionDate: safeDate,
        fundingSourceName: String(parsed.fundingSourceName || '').slice(0, 60),
        memberName: String(parsed.memberName || 'Bersama').slice(0, 40),
        description: String(parsed.description || rawText).slice(0, 140),
      });
    } catch {
      res.status(500).json({
        error: 'Gagal memahami kalimat transaksi. Coba sertakan nominal yang jelas, misalnya "Beli bensin 100rb".',
      });
    }
  });

  app.post('/api/voice-parse', async (req, res) => {
    if (!req.is('application/json')) {
      res.status(415).json({ error: 'Format permintaan harus berupa JSON.' });
      return;
    }

    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authUser || !authUser.emailVerified) {
      res.status(401).json({
        error: 'Sesi login tidak valid. Silakan masuk ulang terlebih dahulu.',
      });
      return;
    }

    const userLimit = checkRateLimit(`ai_uid:${authUser.uid}`, 20, 60_000);
    if (!userLimit.allowed) {
      res.setHeader('Retry-After', String(userLimit.retryAfterSec));
      res.status(429).json({
        error: `Terlalu banyak permintaan AI dalam 1 menit. Tunggu ${userLimit.retryAfterSec} detik.`,
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: 'Layanan suara AI belum aktif karena GEMINI_API_KEY belum tersedia di Settings > Secrets.',
      });
      return;
    }

    const body = req.body as {
      audioBase64?: unknown;
      mimeType?: unknown;
      transcriptHint?: unknown;
      todayDate?: unknown;
      sourceNames?: unknown;
      memberNames?: unknown;
    };
    const rawBase64 = typeof body?.audioBase64 === 'string' ? body.audioBase64.trim() : '';
    const rawMime = typeof body?.mimeType === 'string' ? body.mimeType : '';
    const normalizedMime = normalizeAudioMime(rawMime || 'audio/webm');
    const transcriptHint =
      typeof body?.transcriptHint === 'string'
        ? body.transcriptHint.replace(/[\r\n`]/g, ' ').trim().slice(0, 400)
        : '';

    if (!rawBase64 || rawBase64.length > 6_000_000) {
      res.status(400).json({ error: 'Rekaman suara kosong atau durasi terlalu panjang.' });
      return;
    }
    if (!ALLOWED_AUDIO_MIME.has(normalizedMime)) {
      res.status(400).json({ error: 'Format audio tidak didukung oleh server.' });
      return;
    }
    const cleanBase64 = rawBase64.replace(/^data:[^;]+;base64,/, '');
    if (!cleanBase64 || !/^[A-Za-z0-9+/=]+$/.test(cleanBase64)) {
      res.status(400).json({ error: 'Data rekaman audio tidak valid.' });
      return;
    }

    const todayDate =
      typeof body?.todayDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.todayDate)
        ? body.todayDate
        : new Date().toISOString().slice(0, 10);
    const sourceNames = Array.isArray(body?.sourceNames)
      ? body.sourceNames
          .filter((s): s is string => typeof s === 'string')
          .map((s) => s.replace(/[\r\n"`]/g, ' ').trim().slice(0, 50))
          .slice(0, 30)
      : [];
    const memberNames = Array.isArray(body?.memberNames)
      ? body.memberNames
          .filter((m): m is string => typeof m === 'string')
          .map((m) => m.replace(/[\r\n"`]/g, ' ').trim().slice(0, 40))
          .slice(0, 20)
      : ['Ayah', 'Ibu', 'Bersama'];

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const transcribeRes = await ai.models.generateContent({
        model: 'gemini-3.5-transcribe',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: normalizedMime,
                data: cleanBase64,
              },
            },
            {
              text: 'Transcribe this Indonesian voice note accurately, preserving numbers and Indonesian currency terms like ribu, rb, juta, jt.',
            },
          ],
        },
      });

      const spokenText = (transcribeRes.text ?? '').replace(/[\r\n`]/g, ' ').trim().slice(0, 400);
      const effectiveTranscript = spokenText || transcriptHint;
      if (!effectiveTranscript) {
        res.status(400).json({
          error: 'Suara belum terdengar jelas. Coba ucapkan lebih dekat dengan mikrofon.',
        });
        return;
      }

      const parsePrompt = [
        `Tanggal hari ini: ${todayDate}.`,
        `Ubah hasil transkrip suara transaksi keluarga berbahasa Indonesia berikut menjadi JSON terstruktur: "${effectiveTranscript}".`,
        'Pahami singkatan angka Indonesia seperti "rb"/"ribu" (x1.000), "jt"/"juta" (x1.000.000), "k" (x1.000).',
        `Jika pengeluaran, pilih kategori tepat dari: ${EXPENSE_CATEGORIES.join(', ')}.`,
        `Jika pemasukan, pilih kategori tepat dari: ${INCOME_CATEGORIES.join(', ')}.`,
        'Berikan juga subCategory singkat yang relevan (atau "" jika tidak spesifik) serta maksimal 4 tag singkat huruf kecil tanpa spasi/#.',
        sourceNames.length > 0
          ? `Cocokkan nama sumber dana paling dekat dari daftar ini jika disebut (atau string kosong ""): ${sourceNames.join(', ')}.`
          : 'Jika sumber dana disebut, tulis namanya; jika tidak, string kosong "".',
        `Cocokkan anggota pencatat paling dekat dari: ${memberNames.join(', ')} (default "Bersama").`,
        'Jika tanggal disebut (mis. "kemarin", "tanggal 5"), ubah menjadi YYYY-MM-DD relatif terhadap tanggal hari ini; jika tidak disebut, gunakan tanggal hari ini.',
      ].join(' ');

      const parseRes = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: parsePrompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              type: { type: Type.STRING },
              category: { type: Type.STRING },
              subCategory: { type: Type.STRING },
              tags: { type: Type.ARRAY, items: { type: Type.STRING } },
              amount: { type: Type.INTEGER },
              transactionDate: { type: Type.STRING },
              fundingSourceName: { type: Type.STRING },
              memberName: { type: Type.STRING },
              description: { type: Type.STRING },
            },
            required: [
              'type',
              'category',
              'amount',
              'transactionDate',
              'fundingSourceName',
              'memberName',
              'description',
            ],
          },
        },
      });

      const parsed = JSON.parse((parseRes.text ?? '{}').trim()) as {
        type?: string;
        category?: string;
        subCategory?: string;
        tags?: unknown;
        amount?: number;
        transactionDate?: string;
        fundingSourceName?: string;
        memberName?: string;
        description?: string;
      };

      const txType = parsed.type === 'income' ? 'income' : 'expense';
      const validCats: readonly string[] =
        txType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
      const matchedCategory = validCats.includes(parsed.category || '')
        ? (parsed.category as string)
        : validCats[0];

      const safeAmount = Math.max(0, Math.min(100_000_000_000, Math.round(Number(parsed.amount) || 0)));
      const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(parsed.transactionDate || '')
        ? (parsed.transactionDate as string)
        : todayDate;

      res.json({
        transcript: effectiveTranscript,
        type: txType,
        category: matchedCategory,
        subCategory: String(parsed.subCategory || '').trim().slice(0, 60),
        tags: sanitizeAiTags(parsed.tags),
        amount: safeAmount,
        transactionDate: safeDate,
        fundingSourceName: String(parsed.fundingSourceName || '').slice(0, 60),
        memberName: String(parsed.memberName || 'Bersama').slice(0, 40),
        description: String(parsed.description || effectiveTranscript).slice(0, 140),
      });
    } catch {
      res.status(500).json({
        error: 'Gagal memproses rekaman suara. Pastikan mikrofon jelas dan coba lagi.',
      });
    }
  });

  app.post('/api/ai-insights', async (req, res) => {
    if (!req.is('application/json')) {
      res.status(415).json({ error: 'Format permintaan harus berupa JSON.' });
      return;
    }

    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authUser || !authUser.emailVerified) {
      res.status(401).json({
        error: 'Sesi login tidak valid. Silakan masuk ulang terlebih dahulu.',
      });
      return;
    }

    const userLimit = checkRateLimit(`ai_uid:${authUser.uid}`, 20, 60_000);
    if (!userLimit.allowed) {
      res.setHeader('Retry-After', String(userLimit.retryAfterSec));
      res.status(429).json({
        error: `Terlalu banyak permintaan AI dalam 1 menit. Tunggu ${userLimit.retryAfterSec} detik.`,
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: 'Layanan AI belum aktif karena GEMINI_API_KEY belum tersedia.',
      });
      return;
    }

    const body = req.body as {
      question?: unknown;
      summaryContext?: unknown;
    };
    const question =
      typeof body?.question === 'string'
        ? body.question.replace(/[\r\n`]/g, ' ').trim().slice(0, 300)
        : '';
    const rawContext = JSON.stringify(body?.summaryContext ?? {}).slice(0, 8000);

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const prompt = [
        'Anda adalah penasihat keuangan keluarga Indonesia yang ramah, objektif, dan ringkas.',
        `Berikut ringkasan data keuangan keluarga (dalam Rupiah): ${rawContext}.`,
        question
          ? `Jawab pertanyaan spesifik pengguna ini secara langsung berdasarkan angka di atas: "${question}".`
          : 'Buat evaluasi kesehatan kas bulan ini, perbandingan dengan bulan sebelumnya bila ada, serta saran penghematan dan target tabungan yang realistis.',
        'Gunakan format Rupiah Indonesia (contoh Rp 1.500.000) dan bahasa Indonesia yang hangat serta praktis.',
      ].join(' ');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              headline: { type: Type.STRING },
              answer: { type: Type.STRING },
              highlights: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              recommendations: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: ['headline', 'answer', 'highlights', 'recommendations'],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        headline?: string;
        answer?: string;
        highlights?: string[];
        recommendations?: string[];
      };

      res.json({
        headline: String(parsed.headline || 'Ringkasan Keuangan Keluarga').slice(0, 140),
        answer: String(parsed.answer || '').slice(0, 1200),
        highlights: Array.isArray(parsed.highlights)
          ? parsed.highlights.slice(0, 4).map((x) => String(x).slice(0, 200))
          : [],
        recommendations: Array.isArray(parsed.recommendations)
          ? parsed.recommendations.slice(0, 4).map((x) => String(x).slice(0, 200))
          : [],
      });
    } catch {
      res.status(500).json({
        error: 'Gagal membuat analisis AI saat ini. Coba lagi sebentar.',
      });
    }
  });

  app.post('/api/parse-marketplace', async (req, res) => {
    if (!req.is('application/json')) {
      res.status(415).json({ error: 'Format permintaan harus berupa JSON.' });
      return;
    }

    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authUser || !authUser.emailVerified) {
      res.status(401).json({
        error: 'Sesi login tidak valid. Silakan masuk ulang terlebih dahulu.',
      });
      return;
    }

    const userLimit = checkRateLimit(`ai_uid:${authUser.uid}`, 20, 60_000);
    if (!userLimit.allowed) {
      res.setHeader('Retry-After', String(userLimit.retryAfterSec));
      res.status(429).json({
        error: `Terlalu banyak permintaan AI dalam 1 menit. Tunggu ${userLimit.retryAfterSec} detik.`,
      });
      return;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: 'Layanan AI belum aktif karena GEMINI_API_KEY belum tersedia di Settings > Secrets.',
      });
      return;
    }

    const body = req.body as { rawText?: unknown; todayDate?: unknown; defaultMode?: unknown };
    const rawText = typeof body?.rawText === 'string' ? body.rawText.trim() : '';
    if (!rawText || rawText.length > 4000) {
      res.status(400).json({
        error: 'Tempel teks rincian pesanan/chat antara 1 hingga 4.000 karakter.',
      });
      return;
    }

    const todayDate =
      typeof body?.todayDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.todayDate)
        ? body.todayDate
        : new Date().toISOString().slice(0, 10);
    const defaultMode = body?.defaultMode === 'income' ? 'income' : 'expense';

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });

      const prompt = [
        `Tanggal hari ini: ${todayDate}. Mode bawaan: ${defaultMode}.`,
        'Ekstrak data transaksi dari teks pesanan marketplace (Shopee, Tokopedia, TikTok Shop, Lazada, Blibli, Grab, Gojek) atau pesan WhatsApp/Telegram berikut:',
        `"""${rawText.slice(0, 3800)}"""`,
        `Jika pengeluaran, pilih kategori tepat dari: ${EXPENSE_CATEGORIES.join(', ')}.`,
        `Jika pemasukan (misal pencairan saldo penjualan seller), pilih kategori tepat dari: ${INCOME_CATEGORIES.join(', ')}.`,
        'Ekstrak daftar nama barang utama (maksimal 8 item) ke array items agar dapat dicocokkan dengan checklist belanja keluarga.',
        'Nominal harus angka bulat Rupiah (total akhir pembayaran / transfer bersih). Tanggal format YYYY-MM-DD (gunakan tanggal hari ini jika tidak tertera).',
      ].join(' ');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              type: { type: Type.STRING },
              marketplace: { type: Type.STRING },
              merchant: { type: Type.STRING },
              category: { type: Type.STRING },
              amount: { type: Type.INTEGER },
              transactionDate: { type: Type.STRING },
              description: { type: Type.STRING },
              items: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
            },
            required: [
              'type',
              'marketplace',
              'merchant',
              'category',
              'amount',
              'transactionDate',
              'description',
              'items',
            ],
          },
        },
      });

      const parsed = JSON.parse((response.text ?? '{}').trim()) as {
        type?: string;
        marketplace?: string;
        merchant?: string;
        category?: string;
        amount?: number;
        transactionDate?: string;
        description?: string;
        items?: string[];
      };

      const txType = parsed.type === 'income' ? 'income' : 'expense';
      const validCats: readonly string[] =
        txType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
      const matchedCategory = validCats.includes(parsed.category || '')
        ? (parsed.category as string)
        : validCats[0];
      const safeAmount = Math.max(0, Math.min(100_000_000_000, Math.round(Number(parsed.amount) || 0)));
      const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(parsed.transactionDate || '')
        ? (parsed.transactionDate as string)
        : todayDate;

      res.json({
        type: txType,
        marketplace: String(parsed.marketplace || 'Marketplace').slice(0, 40),
        merchant: String(parsed.merchant || '').slice(0, 60),
        category: matchedCategory,
        amount: safeAmount,
        transactionDate: safeDate,
        description: String(parsed.description || 'Belanja Marketplace').slice(0, 140),
        items: Array.isArray(parsed.items)
          ? parsed.items.slice(0, 8).map((x) => String(x).trim().slice(0, 80)).filter(Boolean)
          : [],
      });
    } catch {
      res.status(500).json({
        error: 'Gagal mengekstrak teks pesanan marketplace. Pastikan rincian nominal dan barang terlihat jelas.',
      });
    }
  });

  app.get('/api/messaging/status', async (req, res) => {
    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authUser || !authUser.emailVerified) {
      res.status(401).json({
        error: 'Sesi login tidak valid. Silakan masuk ulang terlebih dahulu.',
      });
      return;
    }

    const telegramReady = Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim());
    const whatsappReady = Boolean(
      process.env.WHATSAPP_CLOUD_TOKEN?.trim() && process.env.WHATSAPP_PHONE_NUMBER_ID?.trim(),
    );
    res.json({ telegramReady, whatsappReady });
  });

  app.post('/api/messaging/telegram-send', async (req, res) => {
    if (!req.is('application/json')) {
      res.status(415).json({ error: 'Format permintaan harus berupa JSON.' });
      return;
    }
    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authUser || !authUser.emailVerified) {
      res.status(401).json({ error: 'Sesi login tidak valid.' });
      return;
    }
    const userLimit = checkRateLimit(`msg_uid:${authUser.uid}`, 15, 60_000);
    if (!userLimit.allowed) {
      res.setHeader('Retry-After', String(userLimit.retryAfterSec));
      res.status(429).json({
        error: `Terlalu banyak pengiriman pesan. Tunggu ${userLimit.retryAfterSec} detik.`,
      });
      return;
    }
    const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
    if (!botToken) {
      res.status(503).json({
        error: 'TELEGRAM_BOT_TOKEN belum diatur di Settings > Secrets.',
      });
      return;
    }
    const body = req.body as { chatId?: unknown; text?: unknown };
    const chatId = typeof body?.chatId === 'string' ? body.chatId.trim() : '';
    const text = typeof body?.text === 'string' ? body.text.trim() : '';
    if (!/^-?\d{5,20}$/.test(chatId)) {
      res.status(400).json({ error: 'Chat ID Telegram tidak valid (harus berupa angka, mis. 123456789).' });
      return;
    }
    if (!text || text.length > 2000) {
      res.status(400).json({ error: 'Panjang pesan harus antara 1 hingga 2.000 karakter.' });
      return;
    }
    try {
      const tgRes = await fetch(
        `https://api.telegram.org/bot${encodeURIComponent(botToken)}/sendMessage`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: chatId,
            text,
            disable_web_page_preview: true,
          }),
          signal: AbortSignal.timeout(8000),
        },
      );
      const tgPayload = (await tgRes.json()) as { ok?: boolean; description?: string };
      if (!tgRes.ok || !tgPayload.ok) {
        res.status(502).json({
          error: `Telegram menolak pengiriman (${String(tgPayload.description || tgRes.status).slice(0, 120)}).`,
        });
        return;
      }
      res.json({ ok: true });
    } catch {
      res.status(502).json({ error: 'Gagal menghubungi server Telegram. Coba lagi sebentar.' });
    }
  });

  app.post('/api/messaging/telegram-sync', async (req, res) => {
    if (!req.is('application/json')) {
      res.status(415).json({ error: 'Format permintaan harus berupa JSON.' });
      return;
    }
    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authUser || !authUser.emailVerified) {
      res.status(401).json({ error: 'Sesi login tidak valid.' });
      return;
    }
    const userLimit = checkRateLimit(`msg_uid:${authUser.uid}`, 15, 60_000);
    if (!userLimit.allowed) {
      res.setHeader('Retry-After', String(userLimit.retryAfterSec));
      res.status(429).json({
        error: `Terlalu banyak sinkronisasi Telegram. Tunggu ${userLimit.retryAfterSec} detik.`,
      });
      return;
    }
    const botToken = process.env.TELEGRAM_BOT_TOKEN?.trim();
    if (!botToken) {
      res.status(503).json({
        error: 'TELEGRAM_BOT_TOKEN belum diatur di Settings > Secrets.',
      });
      return;
    }
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      res.status(503).json({
        error: 'GEMINI_API_KEY belum tersedia untuk membaca catatan chat Telegram.',
      });
      return;
    }
    const body = req.body as { chatId?: unknown; todayDate?: unknown };
    const filterChatId = typeof body?.chatId === 'string' ? body.chatId.trim() : '';
    if (filterChatId && !/^-?\d{5,20}$/.test(filterChatId)) {
      res.status(400).json({ error: 'Format Chat ID Telegram tidak valid.' });
      return;
    }
    const todayDate =
      typeof body?.todayDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.todayDate)
        ? body.todayDate
        : new Date().toISOString().slice(0, 10);

    try {
      const tgRes = await fetch(
        `https://api.telegram.org/bot${encodeURIComponent(botToken)}/getUpdates?limit=25&allowed_updates=%5B%22message%22%5D`,
        { signal: AbortSignal.timeout(8000) },
      );
      if (!tgRes.ok) {
        res.status(502).json({ error: 'Gagal mengambil pesan terbaru dari Bot Telegram.' });
        return;
      }
      const tgJson = (await tgRes.json()) as {
        ok?: boolean;
        result?: Array<{
          update_id?: number;
          message?: {
            text?: string;
            date?: number;
            chat?: { id?: number | string };
            from?: { first_name?: string; username?: string };
          };
        }>;
      };
      const updates = Array.isArray(tgJson.result) ? tgJson.result : [];
      const candidateMessages = updates
        .filter((u) => {
          const msg = u.message;
          if (!msg?.text || msg.text.startsWith('/start')) return false;
          if (filterChatId && String(msg.chat?.id ?? '') !== filterChatId) return false;
          return true;
        })
        .slice(-10)
        .map((u) => {
          const msg = u.message!;
          const msgDate = msg.date
            ? new Date(msg.date * 1000).toISOString().slice(0, 10)
            : todayDate;
          return {
            updateId: Number(u.update_id) || 0,
            chatId: String(msg.chat?.id ?? ''),
            senderName: String(msg.from?.first_name || msg.from?.username || 'Telegram').slice(0, 40),
            rawText: msg.text!.replace(/^\/catat(@\S+)?\s*/i, '').trim().slice(0, 300),
            dateHint: msgDate,
          };
        })
        .filter((m) => m.rawText.length > 0);

      if (candidateMessages.length === 0) {
        res.json({ drafts: [] });
        return;
      }

      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });
      const prompt = [
        `Tanggal hari ini: ${todayDate}.`,
        'Ubah daftar pesan catatan kas Telegram berikut menjadi JSON array transaksi. Abaikan pesan yang tidak mengandung nominal atau transaksi (set amount = 0 untuk diabaikan).',
        `Kategori pengeluaran valid: ${EXPENSE_CATEGORIES.join(', ')}.`,
        `Kategori pemasukan valid: ${INCOME_CATEGORIES.join(', ')}.`,
        `Daftar pesan: ${JSON.stringify(candidateMessages)}`,
      ].join(' ');

      const aiRes = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                updateId: { type: Type.INTEGER },
                type: { type: Type.STRING },
                category: { type: Type.STRING },
                amount: { type: Type.INTEGER },
                transactionDate: { type: Type.STRING },
                description: { type: Type.STRING },
              },
              required: ['updateId', 'type', 'category', 'amount', 'transactionDate', 'description'],
            },
          },
        },
      });

      const parsedArr = JSON.parse((aiRes.text ?? '[]').trim()) as Array<{
        updateId?: number;
        type?: string;
        category?: string;
        amount?: number;
        transactionDate?: string;
        description?: string;
      }>;
      const byUpdateId = new Map(candidateMessages.map((m) => [m.updateId, m]));
      const drafts = (Array.isArray(parsedArr) ? parsedArr : [])
        .map((item) => {
          const orig = byUpdateId.get(Number(item.updateId) || 0);
          if (!orig) return null;
          const amount = Math.max(0, Math.min(100_000_000_000, Math.round(Number(item.amount) || 0)));
          if (amount <= 0) return null;
          const txType = item.type === 'income' ? 'income' : 'expense';
          const validCats: readonly string[] =
            txType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
          const category = validCats.includes(item.category || '')
            ? (item.category as string)
            : validCats[0];
          const transactionDate = /^\d{4}-\d{2}-\d{2}$/.test(item.transactionDate || '')
            ? (item.transactionDate as string)
            : orig.dateHint;
          return {
            updateId: orig.updateId,
            chatId: orig.chatId,
            senderName: orig.senderName,
            rawText: orig.rawText,
            type: txType,
            category,
            amount,
            transactionDate,
            description: String(item.description || orig.rawText).slice(0, 140),
          };
        })
        .filter(Boolean);

      res.json({ drafts });
    } catch {
      res.status(500).json({ error: 'Gagal menyinkronkan pesan dari Bot Telegram.' });
    }
  });

  app.post('/api/messaging/whatsapp-send', async (req, res) => {
    if (!req.is('application/json')) {
      res.status(415).json({ error: 'Format permintaan harus berupa JSON.' });
      return;
    }
    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authUser || !authUser.emailVerified) {
      res.status(401).json({ error: 'Sesi login tidak valid.' });
      return;
    }
    const userLimit = checkRateLimit(`msg_uid:${authUser.uid}`, 15, 60_000);
    if (!userLimit.allowed) {
      res.setHeader('Retry-After', String(userLimit.retryAfterSec));
      res.status(429).json({
        error: `Terlalu banyak pengiriman pesan WhatsApp. Tunggu ${userLimit.retryAfterSec} detik.`,
      });
      return;
    }
    const waToken = process.env.WHATSAPP_CLOUD_TOKEN?.trim();
    const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
    if (!waToken || !phoneNumberId || !/^\d{5,30}$/.test(phoneNumberId)) {
      res.status(503).json({
        error: 'WHATSAPP_CLOUD_TOKEN atau WHATSAPP_PHONE_NUMBER_ID belum diatur di Settings > Secrets.',
      });
      return;
    }
    const body = req.body as { phone?: unknown; text?: unknown };
    const rawPhone = typeof body?.phone === 'string' ? body.phone.replace(/[^\d]/g, '') : '';
    const normalizedPhone = rawPhone.startsWith('0') ? `62${rawPhone.slice(1)}` : rawPhone;
    const text = typeof body?.text === 'string' ? body.text.trim() : '';
    if (!/^\d{9,16}$/.test(normalizedPhone)) {
      res.status(400).json({ error: 'Nomor WhatsApp tujuan tidak valid (gunakan awalan 628...).' });
      return;
    }
    if (!text || text.length > 2000) {
      res.status(400).json({ error: 'Panjang pesan harus antara 1 hingga 2.000 karakter.' });
      return;
    }
    try {
      const waRes = await fetch(
        `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${waToken}`,
          },
          body: JSON.stringify({
            messaging_product: 'whatsapp',
            to: normalizedPhone,
            type: 'text',
            text: { body: text },
          }),
          signal: AbortSignal.timeout(8000),
        },
      );
      if (!waRes.ok) {
        const errPayload = (await waRes.json().catch(() => ({}))) as {
          error?: { message?: string };
        };
        res.status(502).json({
          error: `WhatsApp Cloud API menolak pengiriman (${String(errPayload.error?.message || waRes.status).slice(0, 120)}).`,
        });
        return;
      }
      res.json({ ok: true });
    } catch {
      res.status(502).json({ error: 'Gagal menghubungi WhatsApp Cloud API. Coba lagi sebentar.' });
    }
  });

  interface ChatWsClient {
    ws: WebSocket;
    uid: string;
    displayName: string;
    roomId: string;
    isAlive: boolean;
  }

  const chatRooms = new Map<string, Set<ChatWsClient>>();
  const wss = new WebSocketServer({ noServer: true, maxPayload: 16 * 1024 });

  function broadcastPresence(roomId: string) {
    const clients = chatRooms.get(roomId);
    if (!clients) return;
    const uniqueUsers = new Map<string, string>();
    for (const c of clients) {
      if (c.ws.readyState === WebSocket.OPEN) {
        uniqueUsers.set(c.uid, c.displayName);
      }
    }
    const payload = JSON.stringify({
      type: 'presence:state',
      roomId,
      members: Array.from(uniqueUsers.entries()).map(([uid, displayName]) => ({
        uid,
        displayName,
      })),
    });
    for (const c of clients) {
      if (c.ws.readyState === WebSocket.OPEN) {
        c.ws.send(payload);
      }
    }
  }

  function removeClientFromRoom(client: ChatWsClient | null) {
    if (!client || !client.roomId) return;
    const set = chatRooms.get(client.roomId);
    if (!set) return;
    set.delete(client);
    if (set.size === 0) {
      chatRooms.delete(client.roomId);
    } else {
      broadcastPresence(client.roomId);
    }
  }

  const heartbeatInterval = setInterval(() => {
    for (const set of chatRooms.values()) {
      for (const client of set) {
        if (!client.isAlive) {
          client.ws.terminate();
          continue;
        }
        client.isAlive = false;
        client.ws.ping();
      }
    }
  }, 30_000);

  wss.on('close', () => {
    clearInterval(heartbeatInterval);
  });

  wss.on('connection', (ws) => {
    let session: ChatWsClient | null = null;

    ws.on('pong', () => {
      if (session) session.isAlive = true;
    });

    ws.on('message', async (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw)) as Record<string, unknown>;
      } catch {
        return;
      }

      if (msg.type === 'auth') {
        const idToken = typeof msg.idToken === 'string' ? msg.idToken.trim() : '';
        const roomId = typeof msg.roomId === 'string' ? msg.roomId.trim() : '';
        const rawName = typeof msg.displayName === 'string' ? msg.displayName.trim() : '';
        const displayName = rawName.replace(/[\r\n<>]/g, ' ').slice(0, 50) || 'Anggota Keluarga';

        if (!/^[a-zA-Z0-9_-]{4,64}$/.test(roomId)) {
          ws.send(JSON.stringify({ type: 'error', message: 'Kode ruang tidak valid.' }));
          return;
        }

        const verified = await verifyFirebaseIdToken(`Bearer ${idToken}`);
        if (!verified || !verified.emailVerified) {
          ws.send(JSON.stringify({ type: 'error', message: 'Sesi akun tidak valid.' }));
          ws.close(1008, 'Unauthorized');
          return;
        }

        if (session) {
          removeClientFromRoom(session);
        }
        session = {
          ws,
          uid: verified.uid,
          displayName,
          roomId,
          isAlive: true,
        };
        let set = chatRooms.get(roomId);
        if (!set) {
          set = new Set();
          chatRooms.set(roomId, set);
        }
        if (set.size >= 40) {
          ws.send(JSON.stringify({ type: 'error', message: 'Ruang sedang penuh.' }));
          return;
        }
        set.add(session);
        broadcastPresence(roomId);
        return;
      }

      if (!session) return;

      if (msg.type === 'typing') {
        const isTyping = Boolean(msg.isTyping);
        const set = chatRooms.get(session.roomId);
        if (!set) return;
        const payload = JSON.stringify({
          type: 'typing:update',
          roomId: session.roomId,
          uid: session.uid,
          displayName: session.displayName,
          isTyping,
        });
        for (const peer of set) {
          if (peer !== session && peer.ws.readyState === WebSocket.OPEN) {
            peer.ws.send(payload);
          }
        }
      } else if (msg.type === 'ping_message') {
        const set = chatRooms.get(session.roomId);
        if (!set) return;
        const payload = JSON.stringify({
          type: 'chat:ping',
          roomId: session.roomId,
          uid: session.uid,
          displayName: session.displayName,
        });
        for (const peer of set) {
          if (peer !== session && peer.ws.readyState === WebSocket.OPEN) {
            peer.ws.send(payload);
          }
        }
      }
    });

    ws.on('close', () => {
      removeClientFromRoom(session);
      session = null;
    });

    ws.on('error', () => {
      removeClientFromRoom(session);
      session = null;
    });
  });

  httpServer.on('upgrade', (req, socket, head) => {
    try {
      const reqUrl = new URL(req.url || '/', 'http://localhost');
      if (reqUrl.pathname === '/ws/chat') {
        wss.handleUpgrade(req, socket, head, (ws) => {
          wss.emit('connection', ws, req);
        });
      } else if (reqUrl.pathname === '/__vite_ws') {
        // Handled by Vite's attached WebSocket listener
        return;
      } else {
        socket.destroy();
      }
    } catch {
      socket.destroy();
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const disableHmr = process.env.DISABLE_HMR === 'true';
    const vite = await createViteServer({
      server: {
        middlewareMode: { server: httpServer },
        allowedHosts: true,
        hmr: !disableHmr,
        ws: {
          server: httpServer,
          path: '/__vite_ws',
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${port}`);
  });
}

void startServer();
