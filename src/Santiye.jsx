```jsx
import { useState } from "react";

function Santiye() {
  const [santiyeler, setSantiyeler] = useState([]);
  const [ad, setAd] = useState("");
  const [konum, setKonum] = useState("");

  function ekle() {
    if (!ad.trim() || !konum.trim()) {
      alert("Lütfen tüm alanları doldur!");
      return;
    }

    setSantiyeler([
      ...santiyeler,
      { id: Date.now(), ad, konum }
    ]);

    setAd("");
    setKonum("");
  }

  return (
    <div>
      <h1>Şantiye Yönetimi</h1>

      <input
        placeholder="Şantiye adı"
        value={ad}
        onChange={(e) => setAd(e.target.value)}
      />

      <input
        placeholder="Şantiye konumu"
        value={konum}
        onChange={(e) => setKonum(e.target.value)}
      />

      <button onClick={ekle}>Şantiye Ekle</button>

      <h2>Kayıtlı Şantiyeler</h2>

      {santiyeler.map((santiye) => (
        <p key={santiye.id}>
          🏗️ {santiye.ad} — {santiye.konum}
        </p>
      ))}
    </div>
  );
}

export default Santiye;
```