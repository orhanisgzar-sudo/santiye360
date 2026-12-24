
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import Database from "better-sqlite3";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import multer from "multer";
import fs from "fs";
import path from "path";
import crypto from "crypto";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 3000;

const OLLAMA_URL = "http://127.0.0.1:11434/api/chat";
const OLLAMA_MODEL = "qwen3-vl:2b-instruct";

app.use(cors());
app.use(express.json({ limit: "2mb" }));

if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error("JWT_SECRET en az 32 karakter olmalı!");
}

const db = new Database("santiye360.db");

const UPLOAD_DIR = path.join(process.cwd(), "uploads");

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

app.use("/uploads", express.static(UPLOAD_DIR));

const izinVerilenDosyalar = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "video/mp4": ".mp4",
  "video/webm": ".webm",
  "video/quicktime": ".mov"
};

const diskUpload = multer({
  storage: multer.diskStorage({
    destination: (req, file, cb) => {
      cb(null, UPLOAD_DIR);
    },
    filename: (req, file, cb) => {
      const uzanti = izinVerilenDosyalar[file.mimetype];
      cb(null, `${crypto.randomUUID()}${uzanti}`);
    }
  }),
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!izinVerilenDosyalar[file.mimetype]) {
      return cb(new Error("Desteklenmeyen dosya türü."));
    }
    cb(null, true);
  }
});

const memoryUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.mimetype)) {
      return cb(new Error("Yalnızca JPG, PNG veya WEBP fotoğraf yükleyebilirsin."));
    }
    cb(null, true);
  }
});

// Veritabanı tabloları
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ad TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    sifre TEXT NOT NULL,
    rol TEXT NOT NULL CHECK(rol IN ('yonetici', 'muhendis', 'personel'))
  );

  CREATE TABLE IF NOT EXISTS santiyeler (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ad TEXT NOT NULL,
    konum TEXT NOT NULL,
    ilerleme INTEGER DEFAULT 0,
    tarih TEXT NOT NULL,
    olusturan_id INTEGER
  );

  CREATE TABLE IF NOT EXISTS personeller (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ad TEXT NOT NULL,
    soyad TEXT NOT NULL,
    telefon TEXT NOT NULL,
    gorev TEXT NOT NULL,
    santiye_id INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS kontrol_kayitlari (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    kullanici_id INTEGER NOT NULL,
    malzeme TEXT NOT NULL,
    santiye_id INTEGER NOT NULL,
    aciklama TEXT,
    dosya_adi TEXT NOT NULL,
    tur TEXT NOT NULL,
    tarih TEXT NOT NULL,
    analiz TEXT
  );
`);

// Eski veritabanlarına yeni sütun ekle
const kolonlar = db.prepare(
  "PRAGMA table_info(kontrol_kayitlari)"
).all();

if (!kolonlar.some(k => k.name === "dosya_yolu")) {
  db.exec("ALTER TABLE kontrol_kayitlari ADD COLUMN dosya_yolu TEXT");
}

console.log("SQLite tabloları hazır!");

// Yönetici hesabı
const yoneticiVar = db.prepare(
  "SELECT id, email FROM users WHERE rol = 'yonetici' LIMIT 1"
).get();

if (!process.env.ADMIN_NAME || !process.env.ADMIN_EMAIL || !process.env.ADMIN_PASSWORD) {
  throw new Error("Yönetici bilgileri .env dosyasında eksik!");
}

if (!yoneticiVar) {
  const sifreHash = bcrypt.hashSync(process.env.ADMIN_PASSWORD, 12);

  db.prepare(`
    INSERT INTO users (ad, email, sifre, rol)
    VALUES (?, ?, ?, 'yonetici')
  `).run(
    process.env.ADMIN_NAME,
    process.env.ADMIN_EMAIL.toLowerCase(),
    sifreHash
  );

  console.log("İlk yönetici hesabı oluşturuldu!");
} else if (yoneticiVar.email !== process.env.ADMIN_EMAIL.toLowerCase()) {
  const sifreHash = bcrypt.hashSync(process.env.ADMIN_PASSWORD, 12);

  db.prepare(`
    UPDATE users SET ad = ?, email = ?, sifre = ?
    WHERE id = ?
  `).run(
    process.env.ADMIN_NAME,
    process.env.ADMIN_EMAIL.toLowerCase(),
    sifreHash,
    yoneticiVar.id
  );

  console.log("Yönetici hesabı güncellendi!");
}

// Giriş kontrolü
function girisKontrol(req, res, next) {
  const authHeader = req.headers.authorization;

  const token = authHeader?.startsWith("Bearer ")
    ? authHeader.split(" ")[1]
    : null;

  if (!token) {
    return res.status(401).json({ mesaj: "Giriş yapmalısınız." });
  }

  try {
    req.kullanici = jwt.verify(token, process.env.JWT_SECRET);
    next();
  } catch {
    return res.status(401).json({ mesaj: "Oturum geçersiz." });
  }
}

// Yönetici kontrolü
function yoneticiKontrol(req, res, next) {
  if (req.kullanici.rol !== "yonetici") {
    return res.status(403).json({ mesaj: "Bu işlem için yetkiniz yok." });
  }
  next();
}

// Dosyayı güvenli şekilde sil
function dosyayiSil(dosyaYolu) {
  if (!dosyaYolu) return;

  const dosyaAdi = path.basename(dosyaYolu);
  const tamYol = path.join(UPLOAD_DIR, dosyaAdi);

  if (fs.existsSync(tamYol)) {
    fs.unlinkSync(tamYol);
  }
}

// Ana sayfa
app.get("/", (req, res) => {
  res.send("Şantiye360 sunucusu ve veritabanı çalışıyor!");
});

// Giriş
app.post("/api/login", (req, res) => {
  const { email, sifre } = req.body;

  if (!email || !sifre) {
    return res.status(400).json({ mesaj: "E-posta ve şifre gerekli." });
  }

  const kullanici = db.prepare(
    "SELECT * FROM users WHERE email = ?"
  ).get(email.trim().toLowerCase());

  if (!kullanici || !bcrypt.compareSync(sifre, kullanici.sifre)) {
    return res.status(401).json({ mesaj: "E-posta veya şifre hatalı." });
  }

  const token = jwt.sign(
    { id: kullanici.id, rol: kullanici.rol },
    process.env.JWT_SECRET,
    { expiresIn: "8h" }
  );

  res.json({
    mesaj: "Giriş başarılı!",
    token,
    kullanici: {
      id: kullanici.id,
      ad: kullanici.ad,
      email: kullanici.email,
      rol: kullanici.rol
    }
  });
});

// ŞANTİYE API
app.get("/api/santiyeler", girisKontrol, (req, res) => {
  try {
    const santiyeler = db.prepare(`
      SELECT id, ad, konum, ilerleme, tarih
      FROM santiyeler ORDER BY id DESC
    `).all();

    res.json(santiyeler);
  } catch (error) {
    console.error(error);
    res.status(500).json({ mesaj: "Şantiyeler listelenemedi." });
  }
});

app.post("/api/santiyeler", girisKontrol, (req, res) => {
  const { ad, konum } = req.body;

  if (typeof ad !== "string" || typeof konum !== "string" || !ad.trim() || !konum.trim()) {
    return res.status(400).json({ mesaj: "Şantiye adı ve konumu gerekli." });
  }

  try {
    const tarih = new Date().toLocaleDateString("tr-TR");

    const sonuc = db.prepare(`
      INSERT INTO santiyeler (ad, konum, ilerleme, tarih, olusturan_id)
      VALUES (?, ?, 0, ?, ?)
    `).run(ad.trim(), konum.trim(), tarih, req.kullanici.id);

    const santiye = db.prepare(`
      SELECT id, ad, konum, ilerleme, tarih
      FROM santiyeler WHERE id = ?
    `).get(sonuc.lastInsertRowid);

    res.status(201).json({ mesaj: "Şantiye başarıyla eklendi!", santiye });
  } catch (error) {
    console.error(error);
    res.status(500).json({ mesaj: "Şantiye eklenemedi." });
  }
});

app.patch("/api/santiyeler/:id", girisKontrol, (req, res) => {
  const id = Number(req.params.id);
  const { ilerleme } = req.body;

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ mesaj: "Geçersiz şantiye numarası." });
  }

  if (!Number.isInteger(ilerleme) || ilerleme < 0 || ilerleme > 100) {
    return res.status(400).json({ mesaj: "İlerleme 0 ile 100 arasında tam sayı olmalı." });
  }

  try {
    const sonuc = db.prepare(
      "UPDATE santiyeler SET ilerleme = ? WHERE id = ?"
    ).run(ilerleme, id);

    if (!sonuc.changes) {
      return res.status(404).json({ mesaj: "Şantiye bulunamadı." });
    }

    const santiye = db.prepare(`
      SELECT id, ad, konum, ilerleme, tarih
      FROM santiyeler WHERE id = ?
    `).get(id);

    res.json({ mesaj: "İlerleme güncellendi!", santiye });
  } catch (error) {
    console.error(error);
    res.status(500).json({ mesaj: "İlerleme güncellenemedi." });
  }
});

app.delete("/api/santiyeler/:id", girisKontrol, yoneticiKontrol, (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ mesaj: "Geçersiz şantiye numarası." });
  }

  try {
    const sonuc = db.prepare(
      "DELETE FROM santiyeler WHERE id = ?"
    ).run(id);

    if (!sonuc.changes) {
      return res.status(404).json({ mesaj: "Şantiye bulunamadı." });
    }

    res.json({ mesaj: "Şantiye başarıyla silindi!" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ mesaj: "Şantiye silinemedi." });
  }
});

// PERSONEL API
app.get("/api/personeller", girisKontrol, (req, res) => {
  try {
    const personeller = db.prepare(`
      SELECT id, ad, soyad, telefon, gorev, santiye_id AS santiyeId
      FROM personeller ORDER BY id DESC
    `).all();

    res.json(personeller);
  } catch (error) {
    console.error("Personel listeleme hatası:", error);
    res.status(500).json({ mesaj: "Personeller listelenemedi." });
  }
});

app.post("/api/personeller", girisKontrol, (req, res) => {
  const { ad, soyad, telefon, gorev, santiyeId } = req.body;

  if (
    typeof ad !== "string" || !ad.trim() ||
    typeof soyad !== "string" || !soyad.trim() ||
    typeof telefon !== "string" || !telefon.trim() ||
    typeof gorev !== "string" || !gorev.trim() ||
    !Number.isInteger(Number(santiyeId)) || Number(santiyeId) <= 0
  ) {
    return res.status(400).json({ mesaj: "Personel bilgilerini eksiksiz ve doğru gir." });
  }

  try {
    const santiye = db.prepare(
      "SELECT id FROM santiyeler WHERE id = ?"
    ).get(Number(santiyeId));

    if (!santiye) {
      return res.status(400).json({ mesaj: "Seçilen şantiye bulunamadı." });
    }

    const sonuc = db.prepare(`
      INSERT INTO personeller (ad, soyad, telefon, gorev, santiye_id)
      VALUES (?, ?, ?, ?, ?)
    `).run(ad.trim(), soyad.trim(), telefon.trim(), gorev.trim(), Number(santiyeId));

    const personel = db.prepare(`
      SELECT id, ad, soyad, telefon, gorev, santiye_id AS santiyeId
      FROM personeller WHERE id = ?
    `).get(sonuc.lastInsertRowid);

    res.status(201).json({ mesaj: "Personel başarıyla eklendi!", personel });
  } catch (error) {
    console.error("Personel ekleme hatası:", error);
    res.status(500).json({ mesaj: "Personel eklenemedi." });
  }
});

app.delete("/api/personeller/:id", girisKontrol, (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ mesaj: "Geçersiz personel numarası." });
  }

  try {
    const sonuc = db.prepare(
      "DELETE FROM personeller WHERE id = ?"
    ).run(id);

    if (!sonuc.changes) {
      return res.status(404).json({ mesaj: "Personel bulunamadı." });
    }

    res.json({ mesaj: "Personel başarıyla silindi!" });
  } catch (error) {
    console.error("Personel silme hatası:", error);
    res.status(500).json({ mesaj: "Personel silinemedi." });
  }
});

// YÖNETİCİ KULLANICI API
app.post("/api/admin/users", girisKontrol, yoneticiKontrol, (req, res) => {
  const { ad, email, sifre, rol } = req.body;

  if (
    typeof ad !== "string" || !ad.trim() ||
    typeof email !== "string" || !email.trim() ||
    typeof sifre !== "string" || sifre.length < 8 ||
    !["muhendis", "personel"].includes(rol)
  ) {
    return res.status(400).json({
      mesaj: "Bilgileri kontrol et. Şifre en az 8 karakter olmalı."
    });
  }

  try {
    const sifreHash = bcrypt.hashSync(sifre, 12);

    const sonuc = db.prepare(`
      INSERT INTO users (ad, email, sifre, rol)
      VALUES (?, ?, ?, ?)
    `).run(ad.trim(), email.trim().toLowerCase(), sifreHash, rol);

    res.status(201).json({ mesaj: "Kullanıcı oluşturuldu!", id: sonuc.lastInsertRowid });
  } catch (error) {
    if (error.code === "SQLITE_CONSTRAINT_UNIQUE") {
      return res.status(409).json({ mesaj: "Bu e-posta zaten kayıtlı." });
    }

    console.error(error);
    res.status(500).json({ mesaj: "Kullanıcı oluşturulamadı." });
  }
});

// DOSYA YÜKLEME API
app.post(
  "/api/dosya-yukle",
  girisKontrol,
  diskUpload.single("dosya"),
  (req, res) => {
    if (!req.file) {
      return res.status(400).json({ mesaj: "Bir fotoğraf veya video seçmelisin." });
    }

    const tur = req.file.mimetype.startsWith("image/") ? "fotoğraf" : "video";
    const dosyaYolu = `/uploads/${req.file.filename}`;

    res.status(201).json({
      mesaj: "Dosya başarıyla yüklendi!",
      dosyaAdi: req.file.originalname,
      dosyaYolu,
      tur,
      boyut: req.file.size
    });
  }
);

// KONTROL GEÇMİŞİ API
app.get("/api/kontrol-kayitlari", girisKontrol, (req, res) => {
  try {
    const kayitlar = db.prepare(`
      SELECT
        id,
        malzeme,
        santiye_id AS santiyeId,
        aciklama,
        dosya_adi AS dosyaAdi,
        dosya_yolu AS dosyaYolu,
        tur,
        tarih,
        analiz
      FROM kontrol_kayitlari
      ORDER BY id DESC
    `).all();

    res.json(kayitlar);
  } catch (error) {
    console.error("Kontrol geçmişi listeleme hatası:", error);
    res.status(500).json({ mesaj: "Kontrol geçmişi yüklenemedi." });
  }
});

app.post("/api/kontrol-kayitlari", girisKontrol, (req, res) => {
  const {
    malzeme,
    santiyeId,
    aciklama,
    dosyaAdi,
    dosyaYolu,
    tur,
    analiz
  } = req.body;

  if (
    typeof malzeme !== "string" || !malzeme.trim() ||
    !Number.isInteger(Number(santiyeId)) || Number(santiyeId) <= 0 ||
    typeof dosyaAdi !== "string" || !dosyaAdi.trim() ||
    !["fotoğraf", "video"].includes(tur)
  ) {
    return res.status(400).json({
      mesaj: "Kontrol kaydı için gerekli bilgiler eksik veya hatalı."
    });
  }

  if (dosyaYolu && !/^\/uploads\/[a-f0-9-]+\.(jpg|png|webp|mp4|webm|mov)$/i.test(dosyaYolu)) {
    return res.status(400).json({ mesaj: "Geçersiz dosya adresi." });
  }

  try {
    const santiye = db.prepare(
      "SELECT id FROM santiyeler WHERE id = ?"
    ).get(Number(santiyeId));

    if (!santiye) {
      return res.status(400).json({ mesaj: "Şantiye bulunamadı." });
    }

    const tarih = new Date().toLocaleString("tr-TR");

    const sonuc = db.prepare(`
      INSERT INTO kontrol_kayitlari (
        kullanici_id, malzeme, santiye_id, aciklama,
        dosya_adi, dosya_yolu, tur, tarih, analiz
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      req.kullanici.id,
      malzeme.trim(),
      Number(santiyeId),
      String(aciklama || ""),
      dosyaAdi.trim(),
      dosyaYolu || null,
      tur,
      tarih,
      String(analiz || "")
    );

    const kayit = db.prepare(`
      SELECT
        id, malzeme, santiye_id AS santiyeId,
        aciklama, dosya_adi AS dosyaAdi,
        dosya_yolu AS dosyaYolu, tur, tarih, analiz
      FROM kontrol_kayitlari
      WHERE id = ?
    `).get(sonuc.lastInsertRowid);

    res.status(201).json({
      mesaj: "Kontrol kaydı başarıyla kaydedildi!",
      kayit
    });
  } catch (error) {
    console.error("Kontrol kaydı ekleme hatası:", error);
    res.status(500).json({ mesaj: "Kontrol kaydı kaydedilemedi." });
  }
});

app.delete("/api/kontrol-kayitlari/:id", girisKontrol, (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ mesaj: "Geçersiz kontrol kaydı numarası." });
  }

  try {
    const kayit = db.prepare(
      "SELECT dosya_yolu FROM kontrol_kayitlari WHERE id = ?"
    ).get(id);

    if (!kayit) {
      return res.status(404).json({ mesaj: "Kontrol kaydı bulunamadı." });
    }

    db.prepare(
      "DELETE FROM kontrol_kayitlari WHERE id = ?"
    ).run(id);

    dosyayiSil(kayit.dosya_yolu);

    res.json({ mesaj: "Kontrol kaydı ve dosyası silindi!" });
  } catch (error) {
    console.error("Kontrol kaydı silme hatası:", error);
    res.status(500).json({ mesaj: "Kontrol kaydı silinemedi." });
  }
});

// OLLAMA FOTOĞRAF ANALİZİ
app.post(
  "/api/fotograf-analiz",
  girisKontrol,
  memoryUpload.single("foto"),
  async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ mesaj: "Analiz için fotoğraf seçmelisin." });
      }

      const malzeme = String(req.body.malzeme || "Belirtilmedi").slice(0, 200);
      const aciklama = String(req.body.aciklama || "Yok").slice(0, 1000);

      const prompt = `
Sen Şantiye360 için çalışan bir inşaat malzemesi görsel analiz uzmanısın.

Fotoğrafı dikkatlice incele.

Malzeme: ${malzeme}
Kullanıcı açıklaması: ${aciklama}

SADECE aşağıdaki başlıklarla kısa ve net cevap ver:

1. TESPİT EDİLEN MALZEME
Fotoğrafta hangi malzeme veya çalışma alanı görülüyor?

2. GÖRSEL DURUM
Malzemenin fotoğrafta görünen durumunu açıkla.

3. OLASI SORUNLAR
Yalnızca fotoğrafta gerçekten görülebilen sorunları belirt.
Sorun görünmüyorsa bunu açıkça yaz.

4. ÖNERİ
Şantiye personelinin kontrol etmesi gereken noktaları belirt.

KURALLAR:
- En fazla 150 kelime kullan.
- Aynı bilgiyi tekrarlama.
- Görmediğin ayrıntıları uydurma.
- Emin değilsen bunu belirt.
- Fotoğraftan teknik dayanım veya güvenlik uygunluğu hakkında kesin karar verme.
- Türkçe cevap ver.
`;

      console.log("Ollama fotoğraf analizi başlatıldı...");

      const ollamaCevap = await fetch(OLLAMA_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: OLLAMA_MODEL,
          stream: false,
          messages: [{
            role: "user",
            content: prompt,
            images: [req.file.buffer.toString("base64")]
          }],
          options: {
            temperature: 0.1,
            num_predict: 350,
            repeat_penalty: 1.2
          }
        })
      });

      if (!ollamaCevap.ok) {
        const hataMetni = await ollamaCevap.text();
        console.error("Ollama yanıt hatası:", hataMetni);
        return res.status(502).json({
          mesaj: "Ollama yapay zekâsından yanıt alınamadı. Ollama'nın çalıştığını kontrol et."
        });
      }

      const veri = await ollamaCevap.json();
      const analiz = veri.message?.content?.trim();

      if (!analiz) {
        return res.status(502).json({ mesaj: "Yapay zekâ boş bir yanıt döndürdü." });
      }

      console.log("Ollama fotoğraf analizi tamamlandı!");

      res.json({ mesaj: "Fotoğraf başarıyla analiz edildi!", analiz });
    } catch (error) {
      console.error("Ollama fotoğraf analiz hatası:", error);

      if (error.cause?.code === "ECONNREFUSED") {
        return res.status(503).json({
          mesaj: "Ollama çalışmıyor. Ollama uygulamasını açıp tekrar dene."
        });
      }

      res.status(500).json({
        mesaj: error.message || "Fotoğraf analiz edilemedi. Ollama bağlantısını kontrol et.",
        hata: error.cause?.code || error.name
      });
    }
  }
);

// Bulunamayan API adresleri
app.use("/api", (req, res) => {
  res.status(404).json({
    mesaj: "API adresi bulunamadı.",
    adres: req.originalUrl
  });
});

// Hata yönetimi
app.use((error, req, res, next) => {
  console.error("Sunucu hatası:", error);

  if (error instanceof multer.MulterError) {
    return res.status(400).json({
      mesaj: error.code === "LIMIT_FILE_SIZE"
        ? "Dosya en fazla 100 MB olabilir."
        : "Dosya yüklenemedi."
    });
  }

  if (error) {
    return res.status(400).json({
      mesaj: error.message || "İstek işlenemedi."
    });
  }

  next();
});

// Sunucuyu başlat
app.listen(PORT, () => {
  console.log(`Şantiye360 sunucusu http://localhost:${PORT} adresinde çalışıyor.`);
  console.log("SQLite veritabanı hazır!");
  console.log("Personel API hazır!");
  console.log("Kontrol geçmişi API hazır!");
  console.log("Fotoğraf/video yükleme API hazır!");
  console.log("Yapay zekâ: Ollama + Qwen3-VL 2B");
});
