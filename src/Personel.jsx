```jsx
import { useState } from "react";

function Personel() {
  const [liste, setListe] = useState([]);
  const [ad, setAd] = useState("");
  const [gorev, setGorev] = useState("");
  const [telefon, setTelefon] = useState("");

  function ekle() {
    if (!ad.trim() || !gorev.trim() || !telefon.trim()) {
      alert("Lütfen tüm alanları doldur!");
      return;
    }

    setListe([
      ...liste,
      {
        id: Date.now(),
        ad,
        gorev,
        telefon
      }
    ]);

    setAd("");
    setGorev("");
    setTelefon("");
  }

  function sil(id) {
    setListe(liste.filter((kisi) => kisi.id !== id));
  }

  return (
    <div>
      <h1>Personel Yönetimi</h1>

      <input
        placeholder="Ad Soyad"
        value={ad}
        onChange={(e) => setAd(e.target.value)}
      />

      <input
        placeholder="Görev / Meslek"
        value={gorev}
        onChange={(e) => setGorev(e.target.value)}
      />

      <input
        placeholder="Telefon"
        value={telefon}
        onChange={(e) => setTelefon(e.target.value)}
      />

      <button onClick={ekle}>Personel Ekle</button>

      <h2>Personel Listesi</h2>

      {liste.map((kisi) => (
        <div key={kisi.id}>
          <p>
            👷 {kisi.ad} — {kisi.gorev} — {kisi.telefon}
          </p>
          <button onClick={() => sil(kisi.id)}>Sil</button>
        </div>
      ))}
    </div>
  );
}

export default Personel;
```