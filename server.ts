import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { GoogleGenAI, Type } from '@google/genai';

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

async function verifyFirebaseIdToken(authHeader: string | undefined): Promise<{ uid: string } | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length > 8192) {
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
      },
    );
    if (!res.ok) return null;
    const data = (await res.json()) as { users?: Array<{ localId?: string }> };
    const uid = data.users?.[0]?.localId;
    return uid ? { uid } : null;
  } catch {
    return null;
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/scan-receipt', async (req, res) => {
    const authUser = await verifyFirebaseIdToken(req.headers.authorization);
    if (!authUser) {
      res.status(401).json({
        error: 'Sesi login tidak valid. Silakan masuk ulang dengan akun Google terlebih dahulu.',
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

    if (!rawBase64 || rawBase64.length > 10_000_000) {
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
    if (!/^[A-Za-z0-9+/=]+$/.test(cleanBase64)) {
      res.status(400).json({ error: 'Data gambar base64 tidak valid.' });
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
            },
            required: ['type', 'category', 'amount', 'transactionDate', 'merchant', 'description'],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as {
        type?: string;
        category?: string;
        amount?: number;
        transactionDate?: string;
        merchant?: string;
        description?: string;
        confidenceNote?: string;
      };

      const txType = parsed.type === 'income' ? 'income' : 'expense';
      const validCats: readonly string[] =
        txType === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
      const matchedCategory = validCats.includes(parsed.category || '')
        ? (parsed.category as string)
        : validCats[0];

      const safeAmount = Math.max(0, Math.round(Number(parsed.amount) || 0));
      const safeDate = /^\d{4}-\d{2}-\d{2}$/.test(parsed.transactionDate || '')
        ? (parsed.transactionDate as string)
        : '';

      res.json({
        type: txType,
        category: matchedCategory,
        amount: safeAmount,
        transactionDate: safeDate,
        merchant: String(parsed.merchant || '').slice(0, 60),
        description: String(parsed.description || matchedCategory).slice(0, 140),
        confidenceNote: String(parsed.confidenceNote || '').slice(0, 160),
      });
    } catch (error) {
      console.error('Receipt scan failed:', error);
      const msg = error instanceof Error ? error.message : String(error);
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

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${port}`);
  });
}

void startServer();
