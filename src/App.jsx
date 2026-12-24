import { useEffect, useState } from "react";
import { jsPDF } from "jspdf";

const API = "https://santiye360-backend.onrender.com";

const stil = {
  background: "#111827",
  color: "#f9fafb",
  minHeight: "100vh",
  fontFamily: "Arial, sans-serif",
};

function eskiMiktariCoz(miktar) {
  const metin = String(miktar ?? "0");
  const sayi = metin.match(/[\d.,]+/);
  const birim = metin.replace(/[\d.,]/g, "").trim();

  return {
    miktar: sayi ? Number(sayi[0].replace(",", ".")) : 0,
    birim: birim || "adet",
  };
}

function App() {
  const [token, setToken] = useState(
    () => sessionStorage.getItem("token") || ""
  );

  const [kullanici, setKullanici] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem("kullanici") || "null");
    } catch {
      return null;
    }
  });

  const [girisEmail, setGirisEmail] = useState("");
  const [girisSifre, setGirisSifre] = useState("");
  const [girisHata, setGirisHata] = useState("");
  const [girisYukleniyor, setGirisYukleniyor] = useState(false);

  const [yeniKullaniciAdi, setYeniKullaniciAdi] = useState("");
  const [yeniKullaniciEmail, setYeniKullaniciEmail] = useState("");
  const [yeniKullaniciSifre, setYeniKullaniciSifre] = useState("");
  const [yeniKullaniciRol, setYeniKullaniciRol] = useState("muhendis");
  const [kullaniciMesaj, setKullaniciMesaj] = useState("");
  const [kullaniciHata, setKullaniciHata] = useState("");
  const [kullaniciYukleniyor, setKullaniciYukleniyor] = useState(false);

  const [sayfa, setSayfa] = useState("Genel Bakış");
  const [seciliSantiye, setSeciliSantiye] = useState(null);

  const [santiyeler, setSantiyeler] = useState([]);
  const [santiyeYukleniyor, setSantiyeYukleniyor] = useState(false);
  const [santiyeHata, setSantiyeHata] = useState("");
  const [santiyeEkleniyor, setSantiyeEkleniyor] = useState(false);
  const [ilerlemeKaydediliyor, setIlerlemeKaydediliyor] = useState(false);

  const [personeller, setPersoneller] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("personeller") || "[]");
    } catch {
      return [];
    }
  });

  const [malzemeler, setMalzemeler] = useState(() => {
    let kayitlar = [];

    try {
      kayitlar = JSON.parse(localStorage.getItem("malzemeler") || "[]");
    } catch {
      kayitlar = [];
    }

    return kayitlar.map((m) => {
      const eski = eskiMiktariCoz(m.miktar);

      return {
        ...m,
        miktar: Number.isFinite(Number(m.miktar))
          ? Number(m.miktar)
          : eski.miktar,
        birim: m.birim || eski.birim,
        kritikSeviye: Number(m.kritikSeviye ?? 10),
        hareketler: Array.isArray(m.hareketler) ? m.hareketler : [],
      };
    });
  });

  const [devamKayitlari, setDevamKayitlari] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("devamKayitlari") || "[]");
    } catch {
      return [];
    }
  });

  const [kontrolKayitlari, setKontrolKayitlari] = useState([]);
  const [kontrolGecmisiYukleniyor, setKontrolGecmisiYukleniyor] =
    useState(false);

  const [kontrolArama, setKontrolArama] = useState("");
  const [kontrolTurFiltre, setKontrolTurFiltre] = useState("tumu");
  const [kontrolSantiyeFiltre, setKontrolSantiyeFiltre] = useState("");

  const [santiyeAdi, setSantiyeAdi] = useState("");
  const [konum, setKonum] = useState("");

  const [personelAdi, setPersonelAdi] = useState("");
  const [personelSoyadi, setPersonelSoyadi] = useState("");
  const [telefon, setTelefon] = useState("");
  const [gorev, setGorev] = useState("");
  const [personelSantiye, setPersonelSantiye] = useState("");

  const [malzemeAdi, setMalzemeAdi] = useState("");
  const [miktar, setMiktar] = useState("");
  const [birim, setBirim] = useState("adet");
  const [kritikSeviye, setKritikSeviye] = useState("10");
  const [malzemeSantiye, setMalzemeSantiye] = useState("");
  const [stokIslemleri, setStokIslemleri] = useState({});

  const [kontrolDosya, setKontrolDosya] = useState(null);
  const [kontrolMalzeme, setKontrolMalzeme] = useState("");
  const [kontrolSantiye, setKontrolSantiye] = useState("");
  const [kontrolAciklama, setKontrolAciklama] = useState("");
  const [kontrolKaydediliyor, setKontrolKaydediliyor] = useState(false);

  const [kontrolAnaliz, setKontrolAnaliz] = useState("");
  const [analizYukleniyor, setAnalizYukleniyor] = useState(false);
  const [analizHata, setAnalizHata] = useState("");

  // Şantiyeleri sunucudan getir.
  useEffect(() => {
    if (!token) {
      setSantiyeler([]);
      return;
    }

    let aktif = true;

    async function santiyeleriGetir() {
      setSantiyeYukleniyor(true);
      setSantiyeHata("");

      try {
        const cevap = await fetch(`${API}/api/santiyeler`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        const veri = await cevap.json();

        if (!cevap.ok) {
          throw new Error(veri.mesaj || "Şantiyeler yüklenemedi.");
        }

        if (aktif) setSantiyeler(veri);
      } catch (hata) {
        if (aktif) setSantiyeHata(hata.message);
      } finally {
        if (aktif) setSantiyeYukleniyor(false);
      }
    }

    santiyeleriGetir();

    return () => {
      aktif = false;
    };
  }, [token]);

  // Kontrol geçmişini SQLite veritabanından getir.
  useEffect(() => {
    if (!token) {
      setKontrolKayitlari([]);
      return;
    }

    let aktif = true;

    async function kontrolGecmisiniGetir() {
      setKontrolGecmisiYukleniyor(true);

      try {
        const cevap = await fetch(`${API}/api/kontrol-kayitlari`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        const veri = await cevap.json();

        if (!cevap.ok) {
          throw new Error(veri.mesaj || "Kontrol geçmişi yüklenemedi.");
        }

        if (aktif) setKontrolKayitlari(veri);
      } catch (hata) {
        console.error("Kontrol geçmişi yükleme hatası:", hata);
      } finally {
        if (aktif) setKontrolGecmisiYukleniyor(false);
      }
    }

    kontrolGecmisiniGetir();

    return () => {
      aktif = false;
    };
  }, [token]);

  useEffect(() => {
    localStorage.setItem("personeller", JSON.stringify(personeller));
  }, [personeller]);

  useEffect(() => {
    localStorage.setItem("malzemeler", JSON.stringify(malzemeler));
  }, [malzemeler]);

  useEffect(() => {
    localStorage.setItem("devamKayitlari", JSON.stringify(devamKayitlari));
  }, [devamKayitlari]);

  const kart = {
    background: "#1f2937",
    padding: "20px",
    borderRadius: "12px",
    marginBottom: "15px",
  };

  const buton = {
    background: "#f59e0b",
    color: "#111827",
    border: "none",
    padding: "10px 15px",
    borderRadius: "7px",
    cursor: "pointer",
    fontWeight: "bold",
    marginTop: "8px",
  };

  const silButon = {
    ...buton,
    background: "#ef4444",
    color: "white",
    marginLeft: "8px",
  };

  const yesilButon = {
    ...buton,
    background: "#10b981",
    color: "white",
  };

  const maviButon = {
    ...buton,
    background: "#3b82f6",
    color: "white",
    marginLeft: "8px",
  };

  const input = {
    display: "block",
    width: "100%",
    maxWidth: "400px",
    boxSizing: "border-box",
    padding: "12px",
    margin: "10px 0",
    borderRadius: "7px",
    border: "1px solid #4b5563",
    background: "#374151",
    color: "white",
  };

  const santiyeSecim = { ...input, cursor: "pointer" };

  async function girisYap(e) {
    e.preventDefault();
    setGirisHata("");
    setGirisYukleniyor(true);

    try {
      const cevap = await fetch(`${API}/api/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: girisEmail.trim(),
          sifre: girisSifre,
        }),
      });

      const veri = await cevap.json();

      if (!cevap.ok) {
        setGirisHata(veri.mesaj || "E-posta veya şifre hatalı.");
        return;
      }

      sessionStorage.setItem("token", veri.token);
      sessionStorage.setItem("kullanici", JSON.stringify(veri.kullanici));

      setToken(veri.token);
      setKullanici(veri.kullanici);
      setGirisSifre("");
      setSayfa("Genel Bakış");
    } catch {
      setGirisHata("Sunucuya bağlanılamadı. Önce node server.js çalıştır.");
    } finally {
      setGirisYukleniyor(false);
    }
  }

  function cikisYap() {
    sessionStorage.removeItem("token");
    sessionStorage.removeItem("kullanici");
    setToken("");
    setKullanici(null);
    setGirisEmail("");
    setGirisSifre("");
    setGirisHata("");
    setSayfa("Genel Bakış");
    setSeciliSantiye(null);
  }

  async function kullaniciOlustur(e) {
    e.preventDefault();
    setKullaniciMesaj("");
    setKullaniciHata("");
    setKullaniciYukleniyor(true);

    try {
      const cevap = await fetch(`${API}/api/admin/users`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ad: yeniKullaniciAdi.trim(),
          email: yeniKullaniciEmail.trim(),
          sifre: yeniKullaniciSifre,
          rol: yeniKullaniciRol,
        }),
      });

      const veri = await cevap.json();

      if (!cevap.ok) {
        setKullaniciHata(veri.mesaj || "Kullanıcı oluşturulamadı.");
        return;
      }

      setKullaniciMesaj("Kullanıcı başarıyla oluşturuldu.");
      setYeniKullaniciAdi("");
      setYeniKullaniciEmail("");
      setYeniKullaniciSifre("");
      setYeniKullaniciRol("muhendis");
    } catch {
      setKullaniciHata("Sunucuya bağlanılamadı.");
    } finally {
      setKullaniciYukleniyor(false);
    }
  }

  async function santiyeEkle() {
    if (!santiyeAdi.trim() || !konum.trim()) {
      alert("Şantiye adı ve konumunu gir!");
      return;
    }

    setSantiyeEkleniyor(true);
    setSantiyeHata("");

    try {
      const cevap = await fetch(`${API}/api/santiyeler`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ad: santiyeAdi.trim(),
          konum: konum.trim(),
        }),
      });

      const veri = await cevap.json();

      if (!cevap.ok) {
        throw new Error(veri.mesaj || "Şantiye eklenemedi.");
      }

      setSantiyeler((onceki) => [...onceki, veri.santiye]);
      setSantiyeAdi("");
      setKonum("");
      alert("Şantiye başarıyla kaydedildi!");
    } catch (hata) {
      setSantiyeHata(hata.message || "Sunucuya bağlanılamadı.");
    } finally {
      setSantiyeEkleniyor(false);
    }
  }

  async function santiyeSil(id) {
    if (!window.confirm("Bu şantiyeyi kalıcı olarak silmek istiyor musun?")) {
      return;
    }

    try {
      const cevap = await fetch(`${API}/api/santiyeler/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });

      const veri = await cevap.json();

      if (!cevap.ok) {
        throw new Error(veri.mesaj || "Şantiye silinemedi.");
      }

      setSantiyeler((onceki) => onceki.filter((s) => s.id !== id));

      if (seciliSantiye?.id === id) setSeciliSantiye(null);

      alert("Şantiye başarıyla silindi!");
    } catch (hata) {
      alert(hata.message || "Şantiye silinirken hata oluştu.");
    }
  }

  function ilerlemeGuncelle(deger) {
    setSeciliSantiye((onceki) => ({
      ...onceki,
      ilerleme: Number(deger),
    }));
  }

  async function ilerlemeKaydet() {
    if (!seciliSantiye) return;

    setIlerlemeKaydediliyor(true);

    try {
      const cevap = await fetch(
        `${API}/api/santiyeler/${seciliSantiye.id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            ilerleme: Number(seciliSantiye.ilerleme),
          }),
        }
      );

      const veri = await cevap.json();

      if (!cevap.ok) {
        throw new Error(veri.mesaj || "İlerleme kaydedilemedi.");
      }

      setSantiyeler((onceki) =>
        onceki.map((s) => s.id === veri.santiye.id ? veri.santiye : s)
      );

      setSeciliSantiye(veri.santiye);
      alert("İlerleme başarıyla kaydedildi!");
    } catch (hata) {
      alert(hata.message || "İlerleme kaydedilirken hata oluştu.");
    } finally {
      setIlerlemeKaydediliyor(false);
    }
  }

  function personelEkle() {
    if (
      !personelAdi.trim() ||
      !personelSoyadi.trim() ||
      !telefon.trim() ||
      !gorev.trim() ||
      !personelSantiye
    ) {
      alert("Lütfen bütün personel bilgilerini doldur!");
      return;
    }

    setPersoneller((onceki) => [
      ...onceki,
      {
        id: Date.now(),
        ad: personelAdi.trim(),
        soyad: personelSoyadi.trim(),
        telefon: telefon.trim(),
        gorev: gorev.trim(),
        santiyeId: Number(personelSantiye),
      },
    ]);

    setPersonelAdi("");
    setPersonelSoyadi("");
    setTelefon("");
    setGorev("");
    setPersonelSantiye("");
  }

  function iseGeldi(personel) {
    const bugun = new Date().toLocaleDateString("tr-TR");

    const kayitVar = devamKayitlari.some(
      (k) =>
        k.personelId === personel.id &&
        k.tarih === bugun &&
        !k.cikis
    );

    if (kayitVar) {
      alert("Bu personelin açık bir işe giriş kaydı zaten var!");
      return;
    }

    const saat = new Date().toLocaleTimeString("tr-TR", {
      hour: "2-digit",
      minute: "2-digit",
    });

    setDevamKayitlari((onceki) => [
      ...onceki,
      {
        id: `${personel.id}-${Date.now()}`,
        personelId: personel.id,
        personelAdi: `${personel.ad} ${personel.soyad || ""}`.trim(),
        santiyeId: personel.santiyeId,
        tarih: bugun,
        giris: saat,
        cikis: null,
      },
    ]);
  }

  function cikisYapPersonel(personel) {
    const bugun = new Date().toLocaleDateString("tr-TR");

    const kayit = devamKayitlari.find(
      (k) =>
        k.personelId === personel.id &&
        k.tarih === bugun &&
        !k.cikis
    );

    if (!kayit) {
      alert("Bu personelin açık işe giriş kaydı bulunamadı!");
      return;
    }

    const saat = new Date().toLocaleTimeString("tr-TR", {
      hour: "2-digit",
      minute: "2-digit",
    });

    setDevamKayitlari((onceki) =>
      onceki.map((k) =>
        k.id === kayit.id ? { ...k, cikis: saat } : k
      )
    );
  }

  function malzemeEkle() {
    const sayi = Number(miktar);
    const kritik = Number(kritikSeviye);

    if (
      !malzemeAdi.trim() ||
      miktar === "" ||
      !Number.isFinite(sayi) ||
      sayi < 0 ||
      !malzemeSantiye ||
      !birim.trim() ||
      !Number.isFinite(kritik) ||
      kritik < 0
    ) {
      alert("Malzeme bilgilerini doğru şekilde doldur!");
      return;
    }

    setMalzemeler((onceki) => [
      ...onceki,
      {
        id: Date.now(),
        ad: malzemeAdi.trim(),
        miktar: sayi,
        birim: birim.trim(),
        kritikSeviye: kritik,
        santiyeId: Number(malzemeSantiye),
        hareketler: [
          {
            id: Date.now(),
            tur: "İlk stok kaydı",
            miktar: sayi,
            tarih: new Date().toLocaleString("tr-TR"),
          },
        ],
      },
    ]);

    setMalzemeAdi("");
    setMiktar("");
    setBirim("adet");
    setKritikSeviye("10");
    setMalzemeSantiye("");
  }

  function stokIslemi(malzeme, tur) {
    const islemMiktari = Number(stokIslemleri[malzeme.id]);

    if (!Number.isFinite(islemMiktari) || islemMiktari <= 0) {
      alert("Lütfen geçerli bir miktar gir!");
      return;
    }

    if (tur === "Çıkış" && islemMiktari > malzeme.miktar) {
      alert("Stokta bu kadar malzeme bulunmuyor!");
      return;
    }

    const yeniMiktar =
      tur === "Giriş"
        ? malzeme.miktar + islemMiktari
        : malzeme.miktar - islemMiktari;

    const hareket = {
      id: Date.now(),
      tur,
      miktar: islemMiktari,
      tarih: new Date().toLocaleString("tr-TR"),
    };

    setMalzemeler((onceki) =>
      onceki.map((m) =>
        m.id === malzeme.id
          ? {
              ...m,
              miktar: yeniMiktar,
              hareketler: [...(m.hareketler || []), hareket],
            }
          : m
      )
    );

    setStokIslemleri((onceki) => ({
      ...onceki,
      [malzeme.id]: "",
    }));
  }

  function personelSil(id) {
    if (!window.confirm("Bu personeli silmek istiyor musun?")) return;
    setPersoneller((onceki) => onceki.filter((p) => p.id !== id));
  }

  function malzemeSil(id) {
    if (!window.confirm("Bu malzemeyi silmek istiyor musun?")) return;
    setMalzemeler((onceki) => onceki.filter((m) => m.id !== id));
  }

  function kontrolDosyasiSec(dosya) {
    if (!dosya) return;

    if (!dosya.type.startsWith("image/") && !dosya.type.startsWith("video/")) {
      alert("Lütfen bir fotoğraf veya video seç!");
      return;
    }

    if (dosya.size > 50 * 1024 * 1024) {
      alert("Dosya boyutu en fazla 50 MB olabilir.");
      return;
    }

    if (kontrolDosya?.url) {
      URL.revokeObjectURL(kontrolDosya.url);
    }

    const url = URL.createObjectURL(dosya);

    setKontrolDosya({
      dosya,
      url,
      tur: dosya.type.startsWith("video/") ? "video" : "fotoğraf",
    });

    setKontrolAnaliz("");
    setAnalizHata("");
  }

  async function fotografAnalizEt() {
    if (!kontrolDosya || kontrolDosya.tur !== "fotoğraf") {
      setAnalizHata("Önce bir fotoğraf seçmelisin.");
      return;
    }

    if (!kontrolDosya.dosya.type.match(/^image\/(jpeg|png|webp)$/)) {
      setAnalizHata(
        "Yalnızca JPG, PNG veya WEBP fotoğrafları analiz edilebilir."
      );
      return;
    }

    if (kontrolDosya.dosya.size > 10 * 1024 * 1024) {
      setAnalizHata("Fotoğraf en fazla 10 MB olmalıdır.");
      return;
    }

    setAnalizYukleniyor(true);
    setAnalizHata("");
    setKontrolAnaliz("");

    try {
      const formData = new FormData();

      formData.append("foto", kontrolDosya.dosya);
      formData.append("malzeme", kontrolMalzeme);
      formData.append("aciklama", kontrolAciklama);

      const cevap = await fetch(`${API}/api/fotograf-analiz`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      const metin = await cevap.text();

      let veri;

      try {
        veri = JSON.parse(metin);
      } catch {
        veri = { mesaj: metin };
      }

      console.log("OLLAMA ANALİZ CEVABI:", cevap.status, veri);

      if (!cevap.ok) {
        throw new Error(
          veri.mesaj || veri.hata || "Fotoğraf analiz edilemedi."
        );
      }

      setKontrolAnaliz(
        veri.analiz || veri.mesaj || "Analiz sonucu boş döndü."
      );
    } catch (hata) {
      console.error("Ollama fotoğraf analiz hatası:", hata);
      setAnalizHata(hata.message || "Analiz sırasında bir hata oluştu.");
    } finally {
      setAnalizYukleniyor(false);
    }
  }

  // FOTOĞRAF / VİDEO ÖNCE SUNUCUYA YÜKLENİR, SONRA KAYIT OLUŞTURULUR.
  async function kontrolKaydiEkle() {
    if (!kontrolDosya || !kontrolMalzeme.trim() || !kontrolSantiye) {
      alert("Fotoğraf/video, malzeme ve şantiye seçmelisin!");
      return;
    }

    if (kontrolKaydediliyor) return;

    setKontrolKaydediliyor(true);

    try {
      // 1. Dosyayı uploads klasörüne yükle.
      const formData = new FormData();
      formData.append("dosya", kontrolDosya.dosya);

      const yuklemeCevap = await fetch(`${API}/api/dosya-yukle`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      const yuklemeMetni = await yuklemeCevap.text();

      let yuklemeVerisi;

      try {
        yuklemeVerisi = JSON.parse(yuklemeMetni);
      } catch {
        yuklemeVerisi = { mesaj: yuklemeMetni };
      }

      if (!yuklemeCevap.ok) {
        throw new Error(
          yuklemeVerisi.mesaj || "Fotoğraf/video sunucuya yüklenemedi."
        );
      }

      if (!yuklemeVerisi.dosyaYolu) {
        throw new Error("Sunucu dosya adresini göndermedi.");
      }

      // 2. Dosya adresini ve diğer bilgileri SQLite'a kaydet.
      const kayitCevap = await fetch(`${API}/api/kontrol-kayitlari`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          malzeme: kontrolMalzeme.trim(),
          santiyeId: Number(kontrolSantiye),
          aciklama: kontrolAciklama.trim(),
          dosyaAdi: kontrolDosya.dosya.name,
          dosyaYolu: yuklemeVerisi.dosyaYolu,
          tur: kontrolDosya.tur,
          analiz: kontrolAnaliz,
        }),
      });

      const kayitMetni = await kayitCevap.text();

      let kayitVerisi;

      try {
        kayitVerisi = JSON.parse(kayitMetni);
      } catch {
        kayitVerisi = { mesaj: kayitMetni };
      }

      if (!kayitCevap.ok) {
        throw new Error(
          kayitVerisi.mesaj || "Kontrol kaydı oluşturulamadı."
        );
      }

      setKontrolKayitlari((onceki) => [
        kayitVerisi.kayit,
        ...onceki,
      ]);

      if (kontrolDosya?.url) {
        URL.revokeObjectURL(kontrolDosya.url);
      }

      setKontrolDosya(null);
      setKontrolMalzeme("");
      setKontrolSantiye("");
      setKontrolAciklama("");
      setKontrolAnaliz("");
      setAnalizHata("");

      alert("Fotoğraf/video ve kontrol kaydı başarıyla kaydedildi!");
    } catch (hata) {
      console.error("Kontrol kaydı hatası:", hata);
      alert(hata.message || "Kontrol kaydı kaydedilemedi.");
    } finally {
      setKontrolKaydediliyor(false);
    }
  }

  async function kontrolKaydiSil(id) {
    if (!window.confirm("Bu kontrol kaydını silmek istiyor musun?")) {
      return;
    }

    try {
      const cevap = await fetch(`${API}/api/kontrol-kayitlari/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const veri = await cevap.json();

      if (!cevap.ok) {
        throw new Error(veri.mesaj || "Kontrol kaydı silinemedi.");
      }

      setKontrolKayitlari((onceki) =>
        onceki.filter((k) => k.id !== id)
      );

      alert("Kontrol kaydı ve dosyası silindi!");
    } catch (hata) {
      alert(hata.message || "Kontrol kaydı silinemedi.");
    }
  }

  function menuAc(ad) {
    setSayfa(ad);
    setSeciliSantiye(null);
  }

  function santiyeAdiBul(id) {
    return (
      santiyeler.find((s) => String(s.id) === String(id))?.ad ||
      "Genel Kayıt"
    );
  }

  // PDF RAPOR OLUŞTURMA
  function pdfRaporOlustur() {
    try {
      const doc = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
      });

      const sayfaGenislik = doc.internal.pageSize.getWidth();
      const sayfaYukseklik = doc.internal.pageSize.getHeight();
      const sol = 15;
      const sag = sayfaGenislik - 15;
      const kullanilabilirGenislik = sag - sol;

      let y = 20;
      let sayfaNo = 1;

      function pdfMetin(metin) {
        return String(metin ?? "")
          .replace(/İ/g, "I")
          .replace(/ı/g, "i")
          .replace(/Ş/g, "S")
          .replace(/ş/g, "s")
          .replace(/Ğ/g, "G")
          .replace(/ğ/g, "g")
          .replace(/Ü/g, "U")
          .replace(/ü/g, "u")
          .replace(/Ö/g, "O")
          .replace(/ö/g, "o")
          .replace(/Ç/g, "C")
          .replace(/ç/g, "c");
      }

      function altBilgi() {
        doc.setFontSize(8);
        doc.setTextColor(120, 120, 120);
        doc.text(
          `Santiye360 | Rapor tarihi: ${new Date().toLocaleDateString("tr-TR")} | Sayfa ${sayfaNo}`,
          sol,
          sayfaYukseklik - 10
        );
      }

      function yeniSayfa() {
        altBilgi();
        doc.addPage();
        sayfaNo += 1;
        y = 20;
      }

      function alanKontrol(yukseklik = 10) {
        if (y + yukseklik > sayfaYukseklik - 20) {
          yeniSayfa();
        }
      }

      function baslik(metin) {
        alanKontrol(18);
        doc.setFont("helvetica", "bold");
        doc.setFontSize(13);
        doc.setTextColor(30, 64, 120);
        doc.text(pdfMetin(metin), sol, y);
        y += 8;

        doc.setDrawColor(210, 210, 210);
        doc.line(sol, y - 3, sag, y - 3);
        y += 3;
      }

      function satir(metin, secenek = {}) {
        const boyut = secenek.boyut || 9;
        const kalin = secenek.kalin || false;
        const renk = secenek.renk || [40, 40, 40];

        doc.setFont("helvetica", kalin ? "bold" : "normal");
        doc.setFontSize(boyut);
        doc.setTextColor(...renk);

        const satirlar = doc.splitTextToSize(
          pdfMetin(metin),
          kullanilabilirGenislik
        );

        const yukseklik = satirlar.length * (boyut * 0.42) + 3;
        alanKontrol(yukseklik);

        doc.text(satirlar, sol, y);
        y += yukseklik;
      }

      function tabloSatiri(sutunlar, genislikler) {
        const metinler = sutunlar.map((deger, index) =>
          doc.splitTextToSize(
            pdfMetin(deger),
            genislikler[index] - 3
          )
        );

        const satirYukseklik = Math.max(
          7,
          ...metinler.map((satirlar) => satirlar.length * 4 + 2)
        );

        alanKontrol(satirYukseklik + 2);

        let x = sol;

        sutunlar.forEach((deger, index) => {
          doc.setDrawColor(210, 210, 210);
          doc.rect(x, y - 4, genislikler[index], satirYukseklik);

          doc.setFont("helvetica", "normal");
          doc.setFontSize(8);
          doc.setTextColor(40, 40, 40);

          doc.text(metinler[index], x + 1.5, y);
          x += genislikler[index];
        });

        y += satirYukseklik;
      }

      doc.setFillColor(17, 24, 39);
      doc.rect(0, 0, sayfaGenislik, 48, "F");

      doc.setTextColor(245, 158, 11);
      doc.setFont("helvetica", "bold");
      doc.setFontSize(23);
      doc.text("SANTIYE360", sol, 21);

      doc.setTextColor(255, 255, 255);
      doc.setFontSize(13);
      doc.text("SANTIYE YONETIM RAPORU", sol, 32);

      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.text(
        `Rapor tarihi: ${new Date().toLocaleString("tr-TR")}`,
        sol,
        41
      );

      y = 60;

      baslik("GENEL DURUM OZETI");

      satir(`Toplam santiye sayisi: ${santiyeler.length}`);
      satir(`Toplam personel sayisi: ${personeller.length}`);
      satir(`Toplam malzeme cesidi: ${malzemeler.length}`);
      satir(`Bugun ise gelen personel: ${bugununKayitlari.length}`);
      satir(`Su anda calisan personel: ${calisanSayisi}`);
      satir(`Kritik stoktaki malzeme: ${kritikStokSayisi}`);
      satir(`Toplam kontrol kaydi: ${kontrolKayitlari.length}`);

      baslik("SANTIYE BILGILERI");

      if (santiyeler.length === 0) {
        satir("Kayitli santiye bulunmuyor.");
      } else {
        santiyeler.forEach((s, index) => {
          satir(`${index + 1}. ${s.ad}`, { kalin: true });
          satir(`Konum: ${s.konum}`);
          satir(`Ilerleme: %${s.ilerleme ?? 0}`);
          satir(`Kayit tarihi: ${s.tarih || "Belirtilmemis"}`);
          y += 2;
        });
      }

      baslik("PERSONEL LISTESI");

      if (personeller.length === 0) {
        satir("Kayitli personel bulunmuyor.");
      } else {
        const genislikler = [
          45,
          40,
          40,
          kullanilabilirGenislik - 125,
        ];

        tabloSatiri(
          ["Ad Soyad", "Gorev", "Telefon", "Santiye"],
          genislikler
        );

        personeller.forEach((p) => {
          tabloSatiri(
            [
              `${p.ad || ""} ${p.soyad || ""}`,
              p.gorev || "-",
              p.telefon || "-",
              santiyeAdiBul(p.santiyeId),
            ],
            genislikler
          );
        });

        y += 5;
      }

      baslik("BUGUNKU DEVAM DURUMU");

      if (bugununKayitlari.length === 0) {
        satir("Bugun icin devam kaydi bulunmuyor.");
      } else {
        const genislikler = [
          55,
          40,
          30,
          kullanilabilirGenislik - 125,
        ];

        tabloSatiri(
          ["Personel", "Santiye", "Giris", "Cikis"],
          genislikler
        );

        bugununKayitlari.forEach((k) => {
          tabloSatiri(
            [
              k.personelAdi || "-",
              santiyeAdiBul(k.santiyeId),
              k.giris || "-",
              k.cikis || "Devam ediyor",
            ],
            genislikler
          );
        });

        y += 5;
      }

      baslik("MALZEME VE STOK DURUMU");

      if (malzemeler.length === 0) {
        satir("Kayitli malzeme bulunmuyor.");
      } else {
        const genislikler = [
          43,
          25,
          25,
          35,
          kullanilabilirGenislik - 128,
        ];

        tabloSatiri(
          ["Malzeme", "Miktar", "Birim", "Kritik Seviye", "Santiye"],
          genislikler
        );

        malzemeler.forEach((m) => {
          tabloSatiri(
            [
              m.ad,
              m.miktar,
              m.birim || "adet",
              m.kritikSeviye,
              santiyeAdiBul(m.santiyeId),
            ],
            genislikler
          );

          if (Number(m.miktar) <= Number(m.kritikSeviye)) {
            satir(`UYARI: ${m.ad} kritik stok seviyesinde!`, {
              kalin: true,
              renk: [190, 30, 30],
              boyut: 8,
            });
          }
        });
      }

      baslik("STOK HAREKET GECMISI");

      const stokHareketleri = malzemeler.flatMap((m) =>
        (m.hareketler || []).map((h) => ({
          malzeme: m.ad,
          birim: m.birim || "adet",
          ...h,
        }))
      );

      if (stokHareketleri.length === 0) {
        satir("Stok hareketi bulunmuyor.");
      } else {
        stokHareketleri.forEach((h) => {
          satir(
            `${h.malzeme} | ${h.tur} | ${h.miktar} ${h.birim} | ${h.tarih || ""}`
          );
        });
      }

      baslik("FOTOGRAF / VIDEO KONTROL KAYITLARI");

      if (kontrolKayitlari.length === 0) {
        satir("Kontrol kaydi bulunmuyor.");
      } else {
        kontrolKayitlari.forEach((k, index) => {
          satir(`${index + 1}. ${k.malzeme || "Malzeme belirtilmemis"}`, {
            kalin: true,
          });

          satir(`Santiye: ${santiyeAdiBul(k.santiyeId)}`);
          satir(`Dosya: ${k.dosyaAdi || "-"}`);
          satir(`Tur: ${k.tur || "-"}`);
          satir(`Tarih: ${k.tarih || "-"}`);
          satir(`Aciklama: ${k.aciklama || "Aciklama girilmedi."}`);

          if (k.analiz) {
            satir(`Yapay zeka analizi: ${k.analiz}`);
          }

          y += 3;
        });
      }

      altBilgi();

      const tarih = new Date().toISOString().slice(0, 10);
      doc.save(`Santiye360_Rapor_${tarih}.pdf`);

      alert("PDF raporu başarıyla oluşturuldu ve indirildi!");
    } catch (hata) {
      console.error("PDF rapor hatası:", hata);
      alert("PDF oluşturulurken hata oluştu: " + hata.message);
    }
  }

  const yoneticiMi = kullanici?.rol === "yonetici";
  const personelMi = kullanici?.rol === "personel";

  const tumMenu = [
    "Genel Bakış",
    "Şantiyeler",
    "Personel",
    "Devam Takip",
    "Malzemeler",
    "Fotoğraf Kontrolü",
    "Raporlar",
    ...(yoneticiMi ? ["Kullanıcı Yönetimi", "Ayarlar"] : []),
  ];

  const menu = personelMi
    ? ["Genel Bakış", "Devam Takip"]
    : tumMenu;

  const santiyePersonelleri = seciliSantiye
    ? personeller.filter((p) => p.santiyeId === seciliSantiye.id)
    : personeller;

  const santiyeMalzemeleri = seciliSantiye
    ? malzemeler.filter((m) => m.santiyeId === seciliSantiye.id)
    : malzemeler;

  const bugun = new Date().toLocaleDateString("tr-TR");
  const bugununKayitlari = devamKayitlari.filter((k) => k.tarih === bugun);
  const calisanSayisi = bugununKayitlari.filter((k) => !k.cikis).length;

  const kritikStokSayisi = malzemeler.filter(
    (m) => m.miktar <= m.kritikSeviye
  ).length;

  const filtrelenmisKontrolKayitlari = [...kontrolKayitlari]
    .filter((k) => {
      const arama = kontrolArama.trim().toLocaleLowerCase("tr-TR");

      const malzemeUygun = (k.malzeme || "")
        .toLocaleLowerCase("tr-TR")
        .includes(arama);

      const dosyaUygun = (k.dosyaAdi || "")
        .toLocaleLowerCase("tr-TR")
        .includes(arama);

      const turUygun =
        kontrolTurFiltre === "tumu" || k.tur === kontrolTurFiltre;

      const santiyeUygun =
        kontrolSantiyeFiltre === "" ||
        String(k.santiyeId) === String(kontrolSantiyeFiltre);

      return (malzemeUygun || dosyaUygun) && turUygun && santiyeUygun;
    })
    .sort((a, b) => {
      const tarihA = Number(a.id) || 0;
      const tarihB = Number(b.id) || 0;
      return tarihB - tarihA;
    });

  if (!token || !kullanici) {
    return (
      <div
        style={{
          ...stil,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "20px",
          boxSizing: "border-box",
        }}
      >
        <form
          onSubmit={girisYap}
          style={{
            ...kart,
            width: "100%",
            maxWidth: "420px",
            padding: "32px",
            boxSizing: "border-box",
          }}
        >
          <h1 style={{ color: "#f59e0b", textAlign: "center" }}>
            🏗️ Şantiye360
          </h1>

          <p style={{ color: "#9ca3af", textAlign: "center" }}>
            Şantiye Yönetim Sistemi
          </p>

          <label htmlFor="giris-email">E-posta</label>
          <input
            id="giris-email"
            style={input}
            type="email"
            placeholder="E-posta adresin"
            autoComplete="username"
            value={girisEmail}
            onChange={(e) => setGirisEmail(e.target.value)}
            required
          />

          <label htmlFor="giris-sifre">Şifre</label>
          <input
            id="giris-sifre"
            style={input}
            type="password"
            placeholder="Şifren"
            autoComplete="current-password"
            value={girisSifre}
            onChange={(e) => setGirisSifre(e.target.value)}
            required
          />

          {girisHata && (
            <p style={{ color: "#f87171" }}>{girisHata}</p>
          )}

          <button
            style={{ ...buton, width: "100%", padding: "13px" }}
            type="submit"
            disabled={girisYukleniyor}
          >
            {girisYukleniyor ? "Giriş yapılıyor..." : "Giriş Yap"}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div style={stil}>
      <aside
        style={{
          width: "230px",
          background: "#0b1220",
          position: "fixed",
          left: 0,
          top: 0,
          bottom: 0,
          padding: "20px",
          boxSizing: "border-box",
          overflowY: "auto",
        }}
      >
        <h2 style={{ color: "#f59e0b" }}>🏗️ Şantiye360</h2>
        <p style={{ color: "#9ca3af" }}>Şantiye Yönetim Sistemi</p>

        <div style={{ ...kart, padding: "12px", marginTop: "18px" }}>
          <strong>{kullanici.ad}</strong>

          <p style={{ color: "#9ca3af", margin: "6px 0" }}>
            Rol:{" "}
            {yoneticiMi
              ? "Yönetici"
              : personelMi
              ? "Personel"
              : "Mühendis"}
          </p>

          <button
            style={{ ...silButon, marginLeft: 0, width: "100%" }}
            onClick={cikisYap}
          >
            Çıkış Yap
          </button>
        </div>

        {menu.map((ad) => (
          <button
            key={ad}
            onClick={() => menuAc(ad)}
            style={{
              display: "block",
              width: "100%",
              padding: "13px",
              margin: "8px 0",
              textAlign: "left",
              border: "none",
              borderRadius: "7px",
              cursor: "pointer",
              background: sayfa === ad ? "#f59e0b" : "#1f2937",
              color: sayfa === ad ? "#111827" : "white",
            }}
          >
            {ad}
          </button>
        ))}
      </aside>

      <main
        style={{
          marginLeft: "230px",
          padding: "30px",
          maxWidth: "1200px",
        }}
      >
        <h1 style={{ fontSize: "25px", marginBottom: "20px" }}>
          {seciliSantiye ? "Şantiye Detayları" : sayfa}
        </h1>

        {sayfa === "Genel Bakış" && (
          <>
            <h2>Hoş geldin!</h2>
            <p>Şantiye360 yönetim paneline hoş geldin.</p>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                gap: "15px",
                marginTop: "25px",
              }}
            >
              <div style={kart}>
                <h3>🏗️ Şantiyeler</h3>
                <h1>{santiyeler.length}</h1>
              </div>

              <div style={kart}>
                <h3>👷 Personeller</h3>
                <h1>{personeller.length}</h1>
              </div>

              <div style={kart}>
                <h3>🧱 Malzemeler</h3>
                <h1>{malzemeler.length}</h1>
              </div>

              <div style={kart}>
                <h3>🟢 Bugün Çalışan</h3>
                <h1>{calisanSayisi}</h1>
              </div>

              <div style={kart}>
                <h3>⚠️ Kritik Stok</h3>
                <h1
                  style={{
                    color: kritikStokSayisi > 0 ? "#ef4444" : "#10b981",
                  }}
                >
                  {kritikStokSayisi}
                </h1>
              </div>

              <div style={kart}>
                <h3>📷 Kontrol Kayıtları</h3>
                <h1>{kontrolKayitlari.length}</h1>
              </div>
            </div>
          </>
        )}

        {sayfa === "Şantiyeler" && !seciliSantiye && (
          <>
            <div style={kart}>
              <h2>Yeni Şantiye Ekle</h2>

              <input
                style={input}
                placeholder="Şantiye adı"
                value={santiyeAdi}
                onChange={(e) => setSantiyeAdi(e.target.value)}
              />

              <input
                style={input}
                placeholder="Şantiye konumu"
                value={konum}
                onChange={(e) => setKonum(e.target.value)}
              />

              <button
                style={buton}
                onClick={santiyeEkle}
                disabled={santiyeEkleniyor}
              >
                {santiyeEkleniyor ? "Kaydediliyor..." : "+ Şantiye Ekle"}
              </button>
            </div>

            <h2>Kayıtlı Şantiyeler</h2>

            {santiyeYukleniyor && <p>Şantiyeler yükleniyor...</p>}

            {santiyeHata && (
              <p style={{ color: "#f87171" }}>{santiyeHata}</p>
            )}

            {!santiyeYukleniyor && santiyeler.length === 0 && (
              <div style={kart}>Henüz kayıtlı şantiye bulunmuyor.</div>
            )}

            {santiyeler.map((s) => (
              <div style={kart} key={s.id}>
                <h3>{s.ad}</h3>
                <p>📍 {s.konum}</p>
                <p>📅 {s.tarih}</p>
                <p>İlerleme: %{s.ilerleme}</p>

                <button
                  style={buton}
                  onClick={() => setSeciliSantiye(s)}
                >
                  Detayları Gör
                </button>

                {yoneticiMi && (
                  <button
                    style={silButon}
                    onClick={() => santiyeSil(s.id)}
                  >
                    Sil
                  </button>
                )}
              </div>
            ))}
          </>
        )}

        {sayfa === "Şantiyeler" && seciliSantiye && (
          <div style={kart}>
            <button
              style={buton}
              onClick={() => setSeciliSantiye(null)}
            >
              ← Geri Dön
            </button>

            <h2>{seciliSantiye.ad}</h2>
            <p>📍 {seciliSantiye.konum}</p>
            <p>📅 {seciliSantiye.tarih}</p>

            <h3>İlerleme: %{seciliSantiye.ilerleme}</h3>

            <input
              type="range"
              min="0"
              max="100"
              value={seciliSantiye.ilerleme}
              onChange={(e) => ilerlemeGuncelle(e.target.value)}
              style={{ width: "100%", maxWidth: "400px" }}
            />

            <br />

            <button
              style={yesilButon}
              onClick={ilerlemeKaydet}
              disabled={ilerlemeKaydediliyor}
            >
              {ilerlemeKaydediliyor
                ? "Kaydediliyor..."
                : "İlerlemeyi Kaydet"}
            </button>

            <h2>👷 Bu Şantiyedeki Personeller</h2>

            {santiyePersonelleri.length === 0
              ? <p>Bu şantiyeye henüz personel eklenmemiş.</p>
              : santiyePersonelleri.map((p) => (
                  <div key={p.id} style={kart}>
                    <strong>
                      {p.ad} {p.soyad || ""}
                    </strong>
                    <p>Telefon: {p.telefon || "Belirtilmemiş"}</p>
                    <p>Görev: {p.gorev}</p>

                    <button
                      style={silButon}
                      onClick={() => personelSil(p.id)}
                    >
                      Sil
                    </button>
                  </div>
                ))}

            <h2>🧱 Bu Şantiyedeki Malzemeler</h2>

            {santiyeMalzemeleri.length === 0
              ? <p>Bu şantiyeye henüz malzeme eklenmemiş.</p>
              : santiyeMalzemeleri.map((m) => (
                  <div key={m.id} style={kart}>
                    <strong>{m.ad}</strong>
                    <p>
                      Stok: {m.miktar} {m.birim || ""}
                    </p>
                    <p>Şantiye: {santiyeAdiBul(m.santiyeId)}</p>

                    {m.miktar <= m.kritikSeviye && (
                      <p style={{ color: "#f87171" }}>
                        ⚠️ Kritik stok seviyesi!
                      </p>
                    )}
                  </div>
                ))}
          </div>
        )}

        {sayfa === "Personel" && (
          <>
            <div style={kart}>
              <h2>Personel Ekle</h2>

              <input
                style={input}
                placeholder="Personel adı"
                value={personelAdi}
                onChange={(e) => setPersonelAdi(e.target.value)}
              />

              <input
                style={input}
                placeholder="Personel soyadı"
                value={personelSoyadi}
                onChange={(e) => setPersonelSoyadi(e.target.value)}
              />

              <input
                style={input}
                type="tel"
                placeholder="Telefon numarası"
                value={telefon}
                onChange={(e) => setTelefon(e.target.value)}
              />

              <input
                style={input}
                placeholder="Görevi"
                value={gorev}
                onChange={(e) => setGorev(e.target.value)}
              />

              <select
                style={santiyeSecim}
                value={personelSantiye}
                onChange={(e) => setPersonelSantiye(e.target.value)}
              >
                <option value="">Şantiye seç</option>
                {santiyeler.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.ad}
                  </option>
                ))}
              </select>

              <button style={buton} onClick={personelEkle}>
                + Personel Ekle
              </button>
            </div>

            <h2>Personel Listesi</h2>

            {personeller.length === 0
              ? <div style={kart}>Henüz personel eklenmemiş.</div>
              : personeller.map((p) => {
                  const bugunKaydi = devamKayitlari.find(
                    (k) =>
                      k.personelId === p.id &&
                      k.tarih === bugun &&
                      !k.cikis
                  );

                  const sonKayit = devamKayitlari.find(
                    (k) =>
                      k.personelId === p.id &&
                      k.tarih === bugun
                  );

                  return (
                    <div key={p.id} style={kart}>
                      <h3>
                        👷 {p.ad} {p.soyad || ""}
                      </h3>
                      <p>
                        📞 Telefon: {p.telefon || "Eski kayıtta bulunmuyor"}
                      </p>
                      <p>Görev: {p.gorev}</p>
                      <p>Şantiye: {santiyeAdiBul(p.santiyeId)}</p>

                      {bugunKaydi ? (
                        <>
                          <p style={{ color: "#10b981" }}>
                            🟢 İşe giriş: {bugunKaydi.giris}
                          </p>

                          <button
                            style={silButon}
                            onClick={() => cikisYapPersonel(p)}
                          >
                            Çıkış Yap
                          </button>
                        </>
                      ) : (
                        <>
                          {sonKayit && (
                            <p>
                              Bugünkü giriş: {sonKayit.giris} | Çıkış:{" "}
                              {sonKayit.cikis || "Bekliyor"}
                            </p>
                          )}

                          <button
                            style={yesilButon}
                            onClick={() => iseGeldi(p)}
                          >
                            İşe Geldi
                          </button>
                        </>
                      )}

                      <button
                        style={silButon}
                        onClick={() => personelSil(p.id)}
                      >
                        Personeli Sil
                      </button>
                    </div>
                  );
                })}
          </>
        )}

        {sayfa === "Devam Takip" && (
          <>
            <div style={kart}>
              <h2>📋 Bugünkü Personel Devam Durumu</h2>
              <p>📅 Tarih: {bugun}</p>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))",
                  gap: "12px",
                }}
              >
                <div style={kart}>
                  <h3>Gelen Personel</h3>
                  <h1>{bugununKayitlari.length}</h1>
                </div>

                <div style={kart}>
                  <h3>Çalışan Personel</h3>
                  <h1>{calisanSayisi}</h1>
                </div>

                <div style={kart}>
                  <h3>Çıkış Yapan</h3>
                  <h1>
                    {bugununKayitlari.filter((k) => k.cikis).length}
                  </h1>
                </div>
              </div>
            </div>

            <h2>Günlük Devam Listesi</h2>

            {bugununKayitlari.length === 0
              ? (
                <div style={kart}>
                  Bugün henüz personel devam kaydı bulunmuyor.
                </div>
              )
              : bugununKayitlari.map((k) => (
                  <div key={k.id} style={kart}>
                    <h3>👷 {k.personelAdi}</h3>
                    <p>Şantiye: {santiyeAdiBul(k.santiyeId)}</p>
                    <p>📅 Tarih: {k.tarih}</p>
                    <p>🟢 Giriş: {k.giris}</p>
                    <p>
                      🔴 Çıkış: {k.cikis || "Henüz çıkış yapılmadı"}
                    </p>

                    <p
                      style={{
                        color: k.cikis ? "#9ca3af" : "#10b981",
                      }}
                    >
                      Durum: {k.cikis ? "Mesaisi tamamlandı" : "Çalışıyor"}
                    </p>
                  </div>
                ))}
          </>
        )}

        {sayfa === "Malzemeler" && (
          <>
            <div style={kart}>
              <h2>🧱 Yeni Malzeme Ekle</h2>

              <input
                style={input}
                placeholder="Malzeme adı (ör. Çimento)"
                value={malzemeAdi}
                onChange={(e) => setMalzemeAdi(e.target.value)}
              />

              <input
                style={input}
                type="number"
                min="0"
                placeholder="Başlangıç stok miktarı"
                value={miktar}
                onChange={(e) => setMiktar(e.target.value)}
              />

              <input
                style={input}
                placeholder="Birim (ör. torba, adet, kg)"
                value={birim}
                onChange={(e) => setBirim(e.target.value)}
              />

              <input
                style={input}
                type="number"
                min="0"
                placeholder="Kritik stok seviyesi"
                value={kritikSeviye}
                onChange={(e) => setKritikSeviye(e.target.value)}
              />

              <select
                style={santiyeSecim}
                value={malzemeSantiye}
                onChange={(e) => setMalzemeSantiye(e.target.value)}
              >
                <option value="">Şantiye seç</option>
                {santiyeler.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.ad}
                  </option>
                ))}
              </select>

              <button style={buton} onClick={malzemeEkle}>
                + Malzeme Ekle
              </button>
            </div>

            <div style={kart}>
              <h2>📊 Stok Özeti</h2>
              <p>Toplam malzeme çeşidi: {malzemeler.length}</p>

              <p
                style={{
                  color: kritikStokSayisi > 0 ? "#f87171" : "#10b981",
                }}
              >
                Kritik seviyedeki malzeme: {kritikStokSayisi}
              </p>
            </div>

            <h2>Malzeme ve Stok Listesi</h2>

            {malzemeler.length === 0
              ? <div style={kart}>Henüz malzeme eklenmemiş.</div>
              : malzemeler.map((m) => (
                  <div key={m.id} style={kart}>
                    <h3>🧱 {m.ad}</h3>

                    <h2
                      style={{
                        color:
                          m.miktar <= m.kritikSeviye
                            ? "#f87171"
                            : "#10b981",
                      }}
                    >
                      {m.miktar} {m.birim}
                    </h2>

                    <p>Şantiye: {santiyeAdiBul(m.santiyeId)}</p>
                    <p>
                      Kritik stok seviyesi: {m.kritikSeviye} {m.birim}
                    </p>

                    {m.miktar <= m.kritikSeviye && (
                      <p style={{ color: "#f87171", fontWeight: "bold" }}>
                        ⚠️ DİKKAT: Bu malzemenin stoğu kritik seviyede!
                      </p>
                    )}

                    <div style={{ marginTop: "15px" }}>
                      <input
                        style={input}
                        type="number"
                        min="0.01"
                        step="any"
                        placeholder="İşlem miktarı"
                        value={stokIslemleri[m.id] ?? ""}
                        onChange={(e) =>
                          setStokIslemleri((onceki) => ({
                            ...onceki,
                            [m.id]: e.target.value,
                          }))
                        }
                      />

                      <button
                        style={yesilButon}
                        onClick={() => stokIslemi(m, "Giriş")}
                      >
                        + Stok Ekle
                      </button>

                      <button
                        style={maviButon}
                        onClick={() => stokIslemi(m, "Çıkış")}
                      >
                        − Kullan / Stoktan Düş
                      </button>
                    </div>

                    <details style={{ marginTop: "18px" }}>
                      <summary
                        style={{
                          cursor: "pointer",
                          color: "#f59e0b",
                        }}
                      >
                        📋 Stok Hareket Geçmişini Gör
                      </summary>

                      <div style={{ marginTop: "12px" }}>
                        {!m.hareketler || m.hareketler.length === 0
                          ? (
                            <p>Henüz stok hareketi bulunmuyor.</p>
                          )
                          : [...m.hareketler].reverse().map((h) => (
                              <div
                                key={h.id}
                                style={{
                                  borderBottom: "1px solid #374151",
                                  padding: "10px 0",
                                }}
                              >
                                <strong
                                  style={{
                                    color:
                                      h.tur === "Çıkış"
                                        ? "#f87171"
                                        : "#10b981",
                                  }}
                                >
                                  {h.tur === "Çıkış" ? "−" : "+"}
                                  {" "}{h.miktar} {m.birim}
                                </strong>

                                <p>{h.tur}</p>

                                <small style={{ color: "#9ca3af" }}>
                                  {h.tarih}
                                </small>
                              </div>
                            ))}
                      </div>
                    </details>

                    <button
                      style={silButon}
                      onClick={() => malzemeSil(m.id)}
                    >
                      Malzemeyi Sil
                    </button>
                  </div>
                ))}
          </>
        )}

        {sayfa === "Fotoğraf Kontrolü" && (
          <>
            <div style={kart}>
              <h2>📷 Malzeme Fotoğraf / Video Kontrolü</h2>
              <p>
                Şantiyedeki malzemeyi fotoğraf veya video ile kayıt altına al.
              </p>

              <input
                style={input}
                placeholder="Malzeme adı (ör. Çimento)"
                value={kontrolMalzeme}
                onChange={(e) => setKontrolMalzeme(e.target.value)}
              />

              <select
                style={santiyeSecim}
                value={kontrolSantiye}
                onChange={(e) => setKontrolSantiye(e.target.value)}
              >
                <option value="">Şantiye seç</option>

                {santiyeler.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.ad}
                  </option>
                ))}
              </select>

              <textarea
                style={{
                  ...input,
                  minHeight: "100px",
                  resize: "vertical",
                }}
                placeholder="Kontrol açıklaması (ör. Malzeme ambalajında hasar var...)"
                value={kontrolAciklama}
                onChange={(e) => setKontrolAciklama(e.target.value)}
              />

              <label style={{ display: "block", margin: "15px 0" }}>
                Fotoğraf veya video seç:

                <input
                  style={{ ...input, background: "#1f2937" }}
                  type="file"
                  accept="image/*,video/*"
                  capture="environment"
                  onChange={(e) =>
                    kontrolDosyasiSec(e.target.files?.[0])
                  }
                />
              </label>

              {kontrolDosya && (
                <div style={{ marginTop: "20px" }}>
                  <h3>Seçilen dosya: {kontrolDosya.dosya.name}</h3>

                  {kontrolDosya.tur === "video"
                    ? (
                      <video
                        src={kontrolDosya.url}
                        controls
                        style={{
                          width: "100%",
                          maxWidth: "600px",
                          borderRadius: "10px",
                        }}
                      />
                    )
                    : (
                      <img
                        src={kontrolDosya.url}
                        alt="Seçilen malzeme"
                        style={{
                          width: "100%",
                          maxWidth: "600px",
                          borderRadius: "10px",
                        }}
                      />
                    )}

                  <button
                    style={silButon}
                    onClick={() => {
                      URL.revokeObjectURL(kontrolDosya.url);
                      setKontrolDosya(null);
                      setKontrolAnaliz("");
                      setAnalizHata("");
                    }}
                  >
                    Dosyayı Kaldır
                  </button>

                  <div
                    style={{
                      marginTop: "20px",
                      padding: "18px",
                      background: "#111827",
                      border: "1px solid #374151",
                      borderRadius: "10px",
                    }}
                  >
                    <h3 style={{ color: "#a78bfa" }}>
                      🤖 Ollama Yapay Zekâ Analizi
                    </h3>

                    {kontrolDosya.tur === "video" ? (
                      <p style={{ color: "#fbbf24" }}>
                        Video dosyaları kayıt altına alınabilir ancak yapay
                        zekâ analizi için fotoğraf seçmelisin.
                      </p>
                    ) : (
                      <>
                        <p style={{ color: "#9ca3af" }}>
                          Fotoğrafı yerel Qwen3-VL yapay zekâ modeline
                          göndererek malzemenin görünür durumunu inceleyebilirsin.
                        </p>

                        <button
                          style={{
                            ...buton,
                            background: "#8b5cf6",
                            color: "white",
                          }}
                          onClick={fotografAnalizEt}
                          disabled={analizYukleniyor}
                        >
                          {analizYukleniyor
                            ? "Fotoğraf analiz ediliyor..."
                            : "🤖 Yapay Zekâ ile Analiz Et"}
                        </button>
                      </>
                    )}

                    {analizYukleniyor && (
                      <p style={{ color: "#fbbf24" }}>
                        Fotoğraf Qwen3-VL modeline gönderiliyor. Lütfen bekle...
                      </p>
                    )}

                    {analizHata && (
                      <div
                        style={{
                          marginTop: "15px",
                          padding: "12px",
                          background: "#450a0a",
                          borderRadius: "8px",
                          color: "#fca5a5",
                        }}
                      >
                        <strong>Analiz hatası:</strong>
                        <p>{analizHata}</p>
                      </div>
                    )}

                    {kontrolAnaliz && (
                      <div
                        style={{
                          marginTop: "18px",
                          padding: "16px",
                          background: "#172554",
                          border: "1px solid #3b82f6",
                          borderRadius: "10px",
                          whiteSpace: "pre-wrap",
                          lineHeight: "1.7",
                        }}
                      >
                        <h3
                          style={{
                            color: "#93c5fd",
                            marginTop: 0,
                          }}
                        >
                          📋 Analiz Sonucu
                        </h3>

                        {kontrolAnaliz}

                        <p
                          style={{
                            color: "#fbbf24",
                            fontSize: "12px",
                            marginBottom: 0,
                          }}
                        >
                          Bu sonuç yapay zekâ tarafından hazırlanmış ön
                          değerlendirmedir. Kesin teknik kalite veya güvenlik
                          onayı yerine geçmez.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              <button
                style={yesilButon}
                onClick={kontrolKaydiEkle}
                disabled={kontrolKaydediliyor}
              >
                {kontrolKaydediliyor
                  ? "Dosya yükleniyor ve kayıt oluşturuluyor..."
                  : "+ Kontrol Kaydı Oluştur"}
              </button>
            </div>

            <h2>📋 Kontrol Geçmişi</h2>

            <div style={kart}>
              <h3>🔎 Kayıt Ara ve Filtrele</h3>

              <input
                style={input}
                type="text"
                placeholder="Malzeme adı veya dosya adına göre ara..."
                value={kontrolArama}
                onChange={(e) => setKontrolArama(e.target.value)}
              />

              <label htmlFor="kontrol-santiye-filtre">
                Şantiyeye göre filtrele
              </label>

              <select
                id="kontrol-santiye-filtre"
                style={santiyeSecim}
                value={kontrolSantiyeFiltre}
                onChange={(e) => setKontrolSantiyeFiltre(e.target.value)}
              >
                <option value="">Tüm şantiyeler</option>
                {santiyeler.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.ad}
                  </option>
                ))}
              </select>

              <label htmlFor="kontrol-tur-filtre">
                Kayıt türüne göre filtrele
              </label>

              <select
                id="kontrol-tur-filtre"
                style={santiyeSecim}
                value={kontrolTurFiltre}
                onChange={(e) => setKontrolTurFiltre(e.target.value)}
              >
                <option value="tumu">Tüm kayıtlar</option>
                <option value="fotoğraf">Sadece fotoğraflar</option>
                <option value="video">Sadece videolar</option>
              </select>

              <button
                style={maviButon}
                onClick={() => {
                  setKontrolArama("");
                  setKontrolSantiyeFiltre("");
                  setKontrolTurFiltre("tumu");
                }}
              >
                Filtreleri Temizle
              </button>

              <p style={{ color: "#9ca3af", marginTop: "18px" }}>
                Gösterilen kayıt: {filtrelenmisKontrolKayitlari.length}
                {" / "}
                Toplam kayıt: {kontrolKayitlari.length}
              </p>
            </div>

            {kontrolGecmisiYukleniyor ? (
              <div style={kart}>Kontrol geçmişi yükleniyor...</div>
            ) : kontrolKayitlari.length === 0 ? (
              <div style={kart}>Henüz kontrol kaydı bulunmuyor.</div>
            ) : filtrelenmisKontrolKayitlari.length === 0 ? (
              <div style={kart}>
                <h3>Sonuç bulunamadı.</h3>
                <p>Arama kelimesini veya filtreleri değiştirmeyi dene.</p>
              </div>
            ) : (
              filtrelenmisKontrolKayitlari.map((k) => (
                <div key={k.id} style={kart}>
                  <h3>🧱 {k.malzeme}</h3>

                  <p>Şantiye: {santiyeAdiBul(k.santiyeId)}</p>
                  <p>Dosya: {k.dosyaAdi}</p>

                  <p>
                    Tür:{" "}
                    <span
                      style={{
                        color: k.tur === "video" ? "#60a5fa" : "#10b981",
                        fontWeight: "bold",
                      }}
                    >
                      {k.tur === "video" ? "🎥 Video" : "📷 Fotoğraf"}
                    </span>
                  </p>

                  <p>Tarih: {k.tarih}</p>
                  <p>Açıklama: {k.aciklama || "Açıklama girilmedi."}</p>

                  {/* KALICI FOTOĞRAF / VİDEO GÖRÜNTÜLEME */}
                  {k.dosyaYolu && (
                    <div style={{ marginTop: "15px" }}>
                      {k.tur === "video" ? (
                        <video
                          src={`${API}${k.dosyaYolu}`}
                          controls
                          preload="metadata"
                          style={{
                            display: "block",
                            width: "100%",
                            maxWidth: "650px",
                            maxHeight: "420px",
                            borderRadius: "10px",
                            background: "#000",
                          }}
                        >
                          Tarayıcın bu videoyu oynatamıyor.
                        </video>
                      ) : (
                        <a
                          href={`${API}${k.dosyaYolu}`}
                          target="_blank"
                          rel="noreferrer"
                        >
                          <img
                            src={`${API}${k.dosyaYolu}`}
                            alt={k.dosyaAdi || "Kontrol fotoğrafı"}
                            loading="lazy"
                            style={{
                              display: "block",
                              width: "100%",
                              maxWidth: "650px",
                              maxHeight: "450px",
                              objectFit: "contain",
                              borderRadius: "10px",
                              background: "#111827",
                            }}
                          />
                        </a>
                      )}
                    </div>
                  )}

                  {!k.dosyaYolu && (
                    <p style={{ color: "#fbbf24" }}>
                      Bu eski kayıtta dosya adresi bulunmuyor.
                    </p>
                  )}

                  {k.analiz && (
                    <div
                      style={{
                        background: "#172554",
                        padding: "12px",
                        borderRadius: "8px",
                        whiteSpace: "pre-wrap",
                      }}
                    >
                      <strong style={{ color: "#93c5fd" }}>
                        🤖 Yapay Zekâ Analizi
                      </strong>
                      <p>{k.analiz}</p>
                    </div>
                  )}

                  <button
                    style={silButon}
                    onClick={() => kontrolKaydiSil(k.id)}
                  >
                    Kaydı Sil
                  </button>
                </div>
              ))
            )}
          </>
        )}

        {sayfa === "Raporlar" && (
          <>
            <div style={kart}>
              <h2>📊 Şantiye360 Proje Raporları</h2>
              <p>
                Projenin güncel verilerinden PDF raporu oluşturabilirsin.
              </p>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
                  gap: "12px",
                  marginTop: "20px",
                }}
              >
                <div style={kart}>
                  <h3>🏗️ Şantiyeler</h3>
                  <h1>{santiyeler.length}</h1>
                </div>

                <div style={kart}>
                  <h3>👷 Personeller</h3>
                  <h1>{personeller.length}</h1>
                </div>

                <div style={kart}>
                  <h3>🧱 Malzemeler</h3>
                  <h1>{malzemeler.length}</h1>
                </div>

                <div style={kart}>
                  <h3>🟢 Bugün Gelen</h3>
                  <h1>{bugununKayitlari.length}</h1>
                </div>

                <div style={kart}>
                  <h3>⚠️ Kritik Stok</h3>
                  <h1
                    style={{
                      color:
                        kritikStokSayisi > 0 ? "#ef4444" : "#10b981",
                    }}
                  >
                    {kritikStokSayisi}
                  </h1>
                </div>

                <div style={kart}>
                  <h3>📷 Kontrol Kayıtları</h3>
                  <h1>{kontrolKayitlari.length}</h1>
                </div>
              </div>

              <div
                style={{
                  marginTop: "20px",
                  padding: "18px",
                  background: "#111827",
                  borderRadius: "10px",
                }}
              >
                <h3>📄 PDF Raporu</h3>

                <p style={{ color: "#9ca3af" }}>
                  Rapor; şantiye, personel, devam, stok ve fotoğraf/video
                  kontrol kayıtlarını içerecektir.
                </p>

                <button
                  style={{
                    ...yesilButon,
                    padding: "14px 22px",
                    fontSize: "15px",
                  }}
                  onClick={pdfRaporOlustur}
                >
                  📥 PDF Raporu Oluştur ve İndir
                </button>
              </div>
            </div>
          </>
        )}

        {sayfa === "Kullanıcı Yönetimi" && yoneticiMi && (
          <div style={kart}>
            <h2>👥 Kullanıcı Hesabı Oluştur</h2>

            <p style={{ color: "#9ca3af" }}>
              Bu ekrandan mühendis ve personel hesapları oluşturabilirsin.
            </p>

            <form onSubmit={kullaniciOlustur}>
              <label htmlFor="yeni-kullanici-adi">Ad Soyad</label>

              <input
                id="yeni-kullanici-adi"
                style={input}
                value={yeniKullaniciAdi}
                onChange={(e) => setYeniKullaniciAdi(e.target.value)}
                placeholder="Ad Soyad"
                required
              />

              <label htmlFor="yeni-kullanici-email">E-posta</label>

              <input
                id="yeni-kullanici-email"
                style={input}
                type="email"
                value={yeniKullaniciEmail}
                onChange={(e) => setYeniKullaniciEmail(e.target.value)}
                placeholder="ornek@mail.com"
                required
              />

              <label htmlFor="yeni-kullanici-sifre">Geçici şifre</label>

              <input
                id="yeni-kullanici-sifre"
                style={input}
                type="password"
                minLength={8}
                autoComplete="new-password"
                value={yeniKullaniciSifre}
                onChange={(e) => setYeniKullaniciSifre(e.target.value)}
                placeholder="En az 8 karakter"
                required
              />

              <label htmlFor="yeni-kullanici-rol">Kullanıcı rolü</label>

              <select
                id="yeni-kullanici-rol"
                style={santiyeSecim}
                value={yeniKullaniciRol}
                onChange={(e) => setYeniKullaniciRol(e.target.value)}
              >
                <option value="muhendis">Mühendis</option>
                <option value="personel">Personel</option>
              </select>

              {kullaniciHata && (
                <p style={{ color: "#f87171" }}>{kullaniciHata}</p>
              )}

              {kullaniciMesaj && (
                <p style={{ color: "#10b981" }}>{kullaniciMesaj}</p>
              )}

              <button
                style={buton}
                type="submit"
                disabled={kullaniciYukleniyor}
              >
                {kullaniciYukleniyor
                  ? "Oluşturuluyor..."
                  : "Kullanıcı Oluştur"}
              </button>
            </form>
          </div>
        )}

        {sayfa === "Ayarlar" && yoneticiMi && (
          <div style={kart}>
            <h2>⚙️ Ayarlar</h2>
            <p>Şantiye360 uygulama ayarları.</p>
            <p>Şantiye kayıtları SQLite veritabanında saklanır.</p>
            <p>
              Personel, stok ve devam kayıtları şimdilik bu tarayıcıda
              saklanır.
            </p>
            <p>
              Kontrol geçmişi SQLite veritabanında tutulur. Fotoğraf ve video
              dosyaları sunucunun uploads klasöründe saklanır.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;