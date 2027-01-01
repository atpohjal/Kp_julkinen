# Kirjainseikkailu

Suomen kirjainten ja äänteiden harjoittelupeli lapselle. Mobiili/Android ensin, toimii selaimessa ja asentuu kotinäytölle (PWA). Ei palvelinta: kaikki tallentuu laitteelle.

Täysi speksi: [SPEC.md](SPEC.md).

## Mitä on valmiina (v0.2)

- **Lumiukko (uusi v0.2):** oma hahmo vierittää lumipallon jokaisesta oikeasta vastauksesta, ja lumiukko kasvaa osa kerrallaan valmiiksi.
- **Sanat vihjeenä (uusi):** äänitä jokaiselle kirjaimelle sana, joka alkaa sillä (esim. mustikka → M). 💡-nappi soittaa sanan äänteen vihjeenä. Asetuksista kysymyksen voi aloittaa myös sanalla (“rapu” → paina R) tai vuorotellen.
- **Omat palauteäänet (uusi):** äänitä oma ääni oikealle vastaukselle, väärälle vastaukselle ja kierroksen valmistumiselle. Oletuksena käytetään vanhoja ääniä.
- **Saippuakuplat (uusi v0.6):** kirjaimet leijuvat hitaasti isoissa kuplissa; oikea kupla puhkaistaan. Sama kysymysmekaniikka kuin muissa kentissä.
- **Pimeä metsä (uusi v0.6):** hahmo hiihtää pimeässä metsässä; jokainen oikea vastaus sytyttää nuotion, näkyvyys kasvaa ja hahmo etenee. Viimeisen jälkeen aamu koittaa ja metsä jää taakse.
- **Kenttien kierto (uusi v0.6):** tuloruutu ja kenttävalikko tarjoavat automaattisesti järjestyksessä seuraavan kentän (aina eri kuin viimeksi pelattu; järjestys: `src/worlds.ts`). Toisen kentän voi aina valita valikosta.
- **Joulukuusi (uusi v0.4):** hahmo hakkaa kirveellä (puunpäreet lentävät, lunta putoaa oksilta), ja viimeinen isku kaataa kuusen; kanto jää jäljelle.
- **Hahmo-valikko (uusi v0.5):** hahmon pukeminen, väri ja satunnainen asu ovat omassa valikossaan (kuvakkeena oma hahmo; hahmoa napauttamalla pääsee myös sinne). Kauppa on pelkkää ostamista: sovita esine hahmolle ja osta, jolloin se puetaan automaattisesti.
- **Valikot (uusi):** päävalikossa ja kentän jälkeisellä tuloruudulla samat kolme kuvaketta: ABC = pelaa (kenttävalikko: lumiukko, joulukuusi, merirosvo), hahmo ja kauppa. Painikkeet näyttävät painalluksen heti, ja kuuntelu- ja vihjenappi ovat lukossa kunnes ääni on soinut loppuun.
- **Palkintojen hinnat säädettävissä:** ⚙️ → Muut → Palkintojen hinnat.
- **Palkintoefektit (kauppa → 🎆):** 🍬 karkkisade 50 💎, 🪩 disco 70 💎 (oma hahmo tanssii), 🚀 ilotulitusraketti 100 💎. Kertakäyttöisiä, voi ostaa useita; käyttö valikosta tai kaupasta.
- **Merirosvo ja ilmapallot:** äänne kuuluu → valitse oikea kirjain → ilmapallo poksahtaa ja merirosvo laskeutuu alemmas; viimeisen pallon jälkeen hän putoaa mereen. Väärä vastaus ei poksahda (ei rangaistusta); toisen virheen jälkeen oikea vastaus näytetään.
- **Kuuntele uudelleen** -nappi aina näkyvissä + valinnainen automaattitoisto 9 s välein.
- **Kirjainten valinta päälle/pois** (⚙️, pidä pohjassa ~1 s). Valittuja kirjaimia kysytään ja vain niistä arvotaan väärät vaihtoehdot.
- **Ei jumiutumista:** sama kirjain ei toistu peräkkäin, enintään 2 kertaa / 10 kysymyksen kierros, väärin mennyt kirjain palaa vasta ≥3 kysymyksen päästä ja vain kerran (testattu: `npm test`).
- **Äänitys suoraan puhelimella** (⚙️ → Äänet) tai tiedoston tuonti. Äänitteet tallentuvat IndexedDB:hen.
- **Oma hahmo:** timantit → kauppa → 26 hassua esinettä, sovitus ennen ostoa, satunnainen asu, väri.
- **Tilastot** kirjaimittain + yleisimmät sekaannukset (esim. M↔N).
- **Varmuuskopio** (vienti/tuonti JSON, sisältää äänitteet), offline-tuki.

Puuttuu vielä: muut teemat (omenat, pahis…), piirtäminen, karttaseikkailu, tavut, pienet kirjaimet.

## Kehitys

```bash
npm install
npm run dev      # http://localhost:5173 (--host: näkyy puhelimelle samassa verkossa)
npm test         # kirjainvalinnan yksikkötestit
npm run build    # tuotantobuild kansioon dist/
```

> Mikrofoni toimii vain **HTTPS:llä tai localhostissa**. Puhelimella testatessa käytä GitHub Pagesia (alla) tai `chrome://inspect` -porttiohjausta.

## Julkaisu Androidille (GitHub Pages)

1. Luo GitHub-repo ja pushaa tämä projekti (`main`-haara).
2. Repo → Settings → Pages → Source: **GitHub Actions**.
3. `.github/workflows/pages.yml` rakentaa ja julkaisee automaattisesti jokaisesta pushista.
4. Avaa `https://<käyttäjä>.github.io/<repo>/` puhelimen Chromessa → valikko ⋮ → **Asenna sovellus**.
5. Mene ⚙️ (pidä pohjassa) → **Äänet** ja äänitä kirjaimet.

> Huom: äänitteet ja edistyminen ovat *laitekohtaisia*. Ota silloin tällöin varmuuskopio (⚙️ → Muut → Vie).

## Rakenne

```
src/selector.ts   kirjaimen valinta (painotus + kovat rajat)  ← testattu
src/state.ts      tallennus (localStorage), tilastot
src/audio.ts      äänitys/toisto (IndexedDB), äänitehosteet
src/scenes.ts     kenttien grafiikka (merirosvo, lumiukko)
src/fireworks.ts  ilotulituksen canvas-animaatio
src/effects.ts    karkkisade ja disco
src/avatar.ts     hahmo + esinekatalogi (ITEMS) – lisää esine lisäämällä rivi
src/main.ts       näkymät ja pelin kulku
```
