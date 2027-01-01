# Kirjainseikkailu – speksi v0.1

Mobiilisuuntautunut selainpeli suomen kirjainten ja äänteiden harjoitteluun. Inspiraationa Ekapeli; päätavoite on korjata sen suurin puute: **kirjainten valintaa ei voi hallita, ja väärin mennyt kirjain (esim. M, N) toistuu loputtomasti**.

---

## 1. Periaatteet

1. **Vanhempi hallitsee sisältöä.** Jokainen kirjain on asetuksista päälle/pois (pelityypeittäin erikseen, jos halutaan).
2. **Ei jumiutumista.** Yksittäinen kirjain ei saa dominoida kierrosta virheiden jälkeenkään (ks. luku 5).
3. **Ei rangaistuksia.** Väärä vastaus = pallo ei poksahda, ei ääniefektiä-"buu", ei pisteiden menetystä. Lapsi huomaa itse, että ei osunut.
4. **Ääni aina uudelleen kuunneltavissa.** Iso kaiutinnappi joka tehtävässä, myös meluisassa ympäristössä.
5. **Mobile first.** Pystysuunta, isot kosketuskohteet (≥ 64 px), ei hover-riippuvuutta, ei tekstiä jota esilukutaidoton tarvitsee.
6. **Yksinkertaisin toimiva ratkaisu.** Ei backendiä, ei tilejä, ei kehysten ylikäyttöä.

---

## 2. Tekninen ratkaisu

| Asia | Valinta | Perustelu |
|---|---|---|
| Alusta | PWA (selainpeli, asennettavissa kotinäytölle) | Toimii puhelimella ja tabletilla, ei app storea |
| Kieli / build | TypeScript + Vite | Kevyt, nopea iterointi |
| Grafiikka | DOM + CSS-animaatiot pelitiloihin, Canvas 2D piirtotehtävään ja karttaan | Phaser tms. todennäköisesti liikaa MVP:hen; voi harkita myöhemmin |
| Tallennus | `localStorage` / IndexedDB + JSON-vienti/tuonti | Ei palvelinta; vienti = varmuuskopio ja siirto laitteelta toiselle |
| Hosting | GitHub Pages (tai Netlify/Cloudflare Pages) | Ilmainen, deploy pushilla |
| Offline | Service worker + äänitiedostojen esivälimuistitus | Peli toimii autossa/mökillä |

### Tallennuksen huomio (epävarmuus)
Selaintallennus voi tyhjentyä: iOS Safari voi poistaa sivuston datan, jos sivustoa ei käytetä pitkään aikaan, ellei se ole lisätty kotinäytölle. Siksi: (a) kehotetaan "Lisää kotinäytölle", (b) kutsutaan `navigator.storage.persist()`, (c) asetuksissa **Vie edistyminen / Tuo edistyminen** -nappi. Tämä kannattaa testata oikeilla laitteilla. Pilvitallennus (tili, synkronointi) jää versioon 2+, jos tarvetta.

> Päätös MVP:lle: tallennus käytössä alusta asti (se on halpaa localStoragella), mutta tilastot/palkinnot eivät ole kriittisiä – jos data katoaa, mitään vakavaa ei menetetä.

---

## 3. Ääni (kriittinen osa)

- **Äänitetyt tiedostot, ei puhesyntetisaattoria.** Selaimen `speechSynthesis` lukisi "R"-kirjaimen luultavasti kirjaimen *nimenä* ("äär"), ei äänteenä ("rrr"), eikä fi-FI-äänten saatavuus ja laatu ole laitteilta taattu. Äänne­harjoitteluun tarvitaan kontrolloitu ääni.
- Kirjainta kohden vähintään kaksi tiedostoa: `fi/phoneme/<kirjain>.mp3` (äänne) ja valinnaisesti `fi/name/<kirjain>.mp3` (kirjaimen nimi). Asetus: kumpaa käytetään.
- **Vanhempi voi äänittää tiedostot itse** (oma ääni on lapselle tuttu ja motivoiva). Vaihtoehtoisesti aluksi generoitu/ostettu äänipaketti, joka korvataan myöhemmin. **Päivitys (v0.1):** äänitys suoraan sovelluksessa (`MediaRecorder`, tallennus IndexedDB:hen) sekä tiedoston tuonti on toteutettu jo ensimmäisessä versiossa, koska kohdelaite on Android. Staattisia äänitiedostoja ei bundlata. Mikrofoni vaatii HTTPS:n (GitHub Pages kelpaa).
- Huomioi suomen äänteiden erityispiirteet: jatkuvat äänteet (a, s, m, n, r, l, v, h, j) voi äännähtää yksinään; sulkuäänteet (k, p, t, b, d, g) tarvitsevat lyhyen tukivokaalin, mutta se pitää pitää mahdollisimman lyhyenä. Pitkä/lyhyt äänne (esim. "ssss" vs "s") kannattaa päättää yhdessä äänitysvaiheessa ja pitää yhtenäisenä.
- Selainrajoitus: ääni vaatii käyttäjän ensimmäisen kosketuksen (iOS) → aloitusnäkymässä "Aloita"-nappi, joka avaa audiokontekstin.
- **Kuuntele uudelleen** -nappi: iso, aina samassa paikassa. Valinnainen asetus: toista ääni automaattisesti uudelleen, jos 8 s ei vastausta.

---

## 4. Kirjaimet

Perusjoukko (oletuksena päällä): **A E I O U Y Ä Ö · H J K L M N P R S T V D**
Harvinaiset / lainakirjaimet (oletuksena pois): **B F G C Q W X Z Å Š Ž**

> Perusteluehdotus: B, F, G, D esiintyvät ensimmäisten lukemisharjoitusten sanoissa vähän, mutta ne voi lisätä erikseen. Lopullinen oletus vanhemman päätettävissä.

Asetusnäkymä: ruudukko kirjaimista, jokainen togglattava. Pikanapit: "Kaikki päälle", "Vain vokaalit", "Vain konsonantit", "Nollaa oletuksiin". Lisäksi **erillinen kirjainvalinta piirtotehtävälle** (vaikeat kirjaimet voi jättää pois piirtämisestä mutta pitää äänneharjoituksessa).

Isot kirjaimet ensin (MVP). Versioon 2: pienet kirjaimet ja isojen/pienten yhdistäminen.

---

## 5. Kirjaimen valinta (korjaa Ekapelin ongelman)

Tämä on speksin tärkein algoritmi. Kaksi tavoitetta ristiriidassa: (a) vaikeita kirjaimia pitää harjoitella enemmän, (b) yksittäinen kirjain ei saa toistua ärsyttävästi.

Kullekin käytössä olevalle kirjaimelle `l` pidetään: yritykset, oikeat, viimeksi nähty, nykyisen sessionin esiintymismäärä.

**Painotettu arvonta:**

```
w(l) = (1 + A · (1 − tarkkuus_l)) · (1 + B · uutuus_l) / (1 + C · viimeaikaiset_l)
```

- `tarkkuus_l`: liukuva (esim. viimeiset 10 yritystä, Laplace-tasoitettu: (oikein+1)/(yritykset+2))
- `uutuus_l`: korkea jos kirjainta on nähty < N kertaa tai ei pitkään aikaan → varmistaa että *jokainen* käytössä oleva kirjain ilmestyy
- `viimeaikaiset_l`: montako kertaa kirjain on ollut viimeisessä 10 kysymyksessä
- Aloitusarvot `A≈1.5, B≈1.0, C≈2` (säädetään kokeilemalla)

**Kovat rajat (takaavat ettei M/N-ongelmaa synny):**
1. Sama kirjain ei voi olla kohteena kahdesti peräkkäin.
2. Sama kirjain enintään 2 kertaa 10 kysymyksen kierroksella (ellei käytössä alle ~5 kirjainta).
3. **Virheen jälkeen ei toisteta heti.** Väärin mennyt kirjain palautuu jonoon aikaisintaan 3 kysymyksen päästä, ja enintään yhden kerran per kierros (spaced retry).
4. Uudet/harvoin nähdyt kirjaimet saavat painoarvoa (`uutuus`-tekijä) – toteutettu pehmeänä painotuksena, ei kovana prosenttirajana.

> **Toteutettu:** `src/selector.ts` + yksikkötestit (`npm test`): ei peräkkäisiä toistoja, kierroskatto, viivästetty yksittäinen uusinta, kaikki kirjaimet tulevat vastaan.

**Häiriövaihtoehdot (monivalinta):** arvotaan käytössä olevista kirjaimista. Asetus *"Samankaltaiset häiriöt"* (esim. M–N, O–Ö, A–Ä, E–F, P–R, B–D): oletuksena **pois** aloittelijalle, päälle kun lapsi on valmis vaikeampaan.

**Vaihtoehtojen määrä:** 3 (aloittelija) → 4 → 6, asetuksena.

**Tilanne jossa lapsi menee väärin:** ensimmäinen virhe → pallo ei poksahda, kohdeääni soi uudelleen automaattisesti, lapsi saa yrittää uudelleen. Toinen virhe samassa kysymyksessä → oikea vaihtoehto korostuu/värähtää, kysymys lasketaan virheeksi ja siirrytään eteenpäin.

---

## 6. Pelimuodot ("tehtävät")

Yhteinen rakenne: kierros = ~10 kysymystä, yksi kerrallaan. Jokaisella muodolla sama ydinrajapinta: `nextQuestion(): {target, options[]}` ja `answer(choice): result`, jolloin uuden pelimuodon lisääminen on vain uusi animaatiokerros.

### 6.1 Äänne → kirjain (MVP)
Kuuluu äänne, ruudulla näkyy 3–6 kirjainta. Kosketa oikeaa.

**Teemat** (sama mekaniikka, eri grafiikka ja palkinto):
- **Merirosvo ja ilmapallot** – merirosvo lentää ilmapalloilla; oikea vastaus puhkaisee yhden ilmapallon, kun kaikki puhki hän putoaa mereen/maahan. *(MVP, kopioi Ekapelin esimerkin.)*
- **Omenat puusta** – oikea vastaus pudottaa omenan koriin; kori täyttyy.
- **Pahis ja taikaiskut** – pahis (demoni/hirviö) ja taikasauva/loitsu; jokainen oikea vastaus = loitsu osuu, pahis kutistuu/pakenee. *(Lapsen suosikki; varmista lapsiystävällinen, ei pelottava tyyli.)*
- **Piparkakkupukit** (joulu) – pukkeja uunista/koristeltavaksi.
- **Vesiilmapallot** (kesä) – vesi­ilmapallo­sota, pahis kastuu.

Teemat ovat vain visuaalisia "skinejä"; kausiteemat voi nostaa esiin päivämäärän mukaan.

### 6.2 Kirjain → äänne (v1.5)
Ruudulla iso kirjain, vaihtoehtona 3–4 äänilaatikkoa (painamalla kuulee äänteen). Tai kirjain → kuva (esim. S → sieni) jos kuvamateriaalia.

### 6.3 Kirjaimen piirtäminen (v2, päälle/pois togglattava)
Äänne kuuluu, lapsi piirtää kirjaimen sormella. Tilat:
- **Ilman apua** – tyhjä alue.
- **Haalea ääriviiva** – harmaa kirjain pohjalla, lapsi piirtää sen päälle (valinnaisesti nuoli/numerot piirtojärjestykselle, v3).

Tunnistus ilman koneoppimista, kevyesti: renderöidään kohdekirjain offscreen-canvasille valitulla fontilla (kirjoituskoulutukseen sopiva selkeä fontti, esim. Andika – tarkista lisenssi ja ulkonäkö), lasketaan
- **kattavuus** = osuus kirjaimen pikseleistä jotka lapsen viiva peittää (paksunnettuna),
- **tarkkuus** = osuus lapsen viivasta joka on kirjaimen sisällä (paksunnettuna).
Hyväksytään jos molemmat ylittävät kynnyksen (säädettävissä, aluksi löysä). Huomio: tämä tarkistaa muodon *paikassaan ja koossaan*, ei tunnista vapaata käsialaa. Täysin vapaa tunnistus ("piirrä mikä tahansa A") vaatisi erillisen tunnistajan (esim. $P-tyyppinen malliverrokki tai pieni ML-malli) – jätetään pois ellei tarvetta. Aluksi hyväksymiskynnys on lempeä, koska ruudulla sormella piirtäminen on epätarkkaa.

Oma kirjainvalinta piirtotehtävälle (ks. luku 4). Väärä/epäonnistunut piirros: "Yritä uudelleen" -nappi, ei rangaistusta; kolmannen yrityksen jälkeen näytä esimerkki kirjaimen piirtämisestä animaationa (v3).

### 6.4 Tavut (jatkokehitys)
Samat mekaniikat, mutta kohteena tavu (ma, sa, ko…). Datamalli suunnitellaan niin että "kohde" on yleinen yksikkö (`unit: letter | syllable`), ei kovakoodattu kirjain.

---

## 7. Maailma / kartta

**MVP:** yksinkertainen valikkokartta – kuva-alue jossa tehtävät ovat "paikkoina" (merirosvolaiva, omenapuu, pipari­talo, …). Napautetaan paikkaa → tehtävä alkaa. Ei hahmon liikuttelua.

**v2:** hahmo seikkailee kaksiulotteisessa kartassa. **Napauta-ja-kävele**: napautus asettaa kohteen, hahmo kävelee sinne (suora reitti tai yksinkertainen ruudukko­reitinhaku, esim. A*). Tehtäväpaikat ovat kartalla, lisäksi kerättäviä esineitä (kolikot/timantit). Tämä on teknisesti hallittavissa, mutta sitä ei kannata tehdä ennen kuin ydinpeli toimii.

---

## 8. Palkinnot ja oma hahmo (avatar) – pelin pääasiallinen motivaattori

Hahmon muokkaus on lapselle tärkein kimmoke, joten se kuuluu **MVP:hen** (pienessä mittakaavassa), ei jälkikäteen lisättäväksi.

### 8.1 Kierto
Tehtävä → kolikot/timantit → **kauppa** → ostettu esine **heti päälle hahmolle** → hahmo näkyy kaikkialla (päävalikko, kartta, minipelien palkintoruutu).

### 8.2 Hahmon rakenne
- Hahmo koostuu **kerroksista (slot)**: perushahmo (ihonväri/väri/eläin valittavissa), **pää** (hatut, peruukit, kruunu, merirosvohattu), **silmät/kasvot** (aurinkolasit, nenä­klovnin pallo, viikset), **vartalo** (paidat, asut, pellen puku), **selkä** (viitta, siivet, reppu), **käsi** (taikasauva, miekka, ilmapallo), **jalat** (kengät, jättitossut), valinnaisesti **lemmikki** ja **tausta**.
- Toteutus: SVG-kerrokset samassa koordinaatistossa (sama `viewBox`, ankkuripisteet), z-järjestys per slot. Yksi slot = yksi esine kerrallaan (paitsi lisukkeet, joita voi olla useita).
- **Dataohjattu kauppa:** esinekatalogi on JSON (`id`, `slot`, `nimi`, `hinta`, `kuva`, `kategoria`), joten uuden esineen lisääminen ei vaadi koodia. Prototyypissä emoji/yksinkertaiset SVG:t paikkamerkkeinä.
- **Hassuudet etusijalle:** pelleenpuku, jättisolmio, banaanihattu, aurinkolasit, peruukit, ankanjalat. Lapsi tykkää "hassusta", ei "tyylikkäästä".

### 8.3 Kauppa ja vaatekaappi
- **Kauppa:** kategoriavälilehdet (hatut, lasit, vaatteet, selkä, käsi, lemmikit, efektit), esine esikatselu **omalla hahmolla ennen ostoa** ("sovita").
- **Vaatekaappi:** omistetut esineet, napauta = pue/riisu; "Satunnainen asu" -nappi (hauska).
- Hinnat portaittain: ensimmäinen esine maksaa 1 kierroksen verran (nopea ensimmäinen palkinto), harvinaisemmat ja isot esineet (esim. koko asu, lemmikki) maksavat enemmän → pitkäjänteinen tavoite.
- Ei oikeaa rahaa, ei mainoksia, ei "ostettu loppuun" -paineita; ostetut esineet eivät katoa.
- **Hahmo mukana minipeleissä:** esim. omenapelissä hahmo kerää omenat, taikapelissä hahmo heittää loitsun, joten asu näkyy myös pelatessa.

### 8.4 Muut palkinnot
- **Valuutta:** kolikot/timantit. Esim. +1 per oikea, +5 bonus täydestä kierroksesta (ei menetystä virheestä).
- **Ilotulitus ja muut efektit:** ostettava "kertakäyttö­efekti", jonka voi laukaista kartalla milloin haluaa.
- **Ei painostusta:** ei ajastimia, ei "streak-menetystä", ei mainoksia, ei oikean rahan ostoksia.
- **Valinnainen vanhempi­palkinto:** vanhempi voi asettaa tavoitteen ("20 kierrosta → jäätelö") – vain muistutus­laskuri.

---

## 9. Tilastot

Kirjainkohtaisesti (ja tehtävätyypeittäin): yritykset, oikein-%, viimeisin harjoitus, trendi (viim. 20 yritystä).

Näkymä (vanhempi­näkymä, suojattu esim. pitkällä painalluksella tai yksinkertaisella laskutehtävällä jottei lapsi eksy siihen):
- Kirjainruudukko väritettynä onnistumis-%:n mukaan (punainen → vihreä), harmaana ne joita ei ole vielä kysytty
- Pikanappi: **"Poista pois päältä kirjaimet joiden onnistumis-% > 95"** / **"Lisää vaikeat"**
- Nollaa tilastot

Tallennetaan myös virheen *tyyppi* (mikä kirjain valittiin väärin) → paljastaa sekoittuvat parit (esim. M↔N) ja voidaan käyttää seuraavassa version häiriövaihtoehtojen valintaan.

---

## 10. Profiilit

Vähintään tuki useammalle lapselle (sisarus­mahdollisuus) – jokaisella oma tilasto, palkinnot ja asetukset. MVP:ssä voi olla yksi profiili, mutta datamalli on valmiiksi `profiles[]`.

---

## 11. Datamalli (luonnos)

```jsonc
{
  "version": 1,
  "profiles": [{
    "id": "p1",
    "name": "Lapsi",
    "settings": {
      "enabledLetters": ["A","E","I", "..."],
      "drawLetters": ["A","I","O","L", "..."],
      "modes": { "sound2letter": true, "letter2sound": false, "draw": false },
      "drawGuide": "outline",         // "none" | "outline"
      "optionCount": 3,
      "similarDistractors": false,
      "audioKind": "phoneme",          // "phoneme" | "name"
      "autoReplaySeconds": 8
    },
    "stats": {
      "A": { "attempts": 12, "correct": 10, "last": "2026-12-24T10:00:00Z",
             "recent": [1,1,0,1,1,1,1,0,1,1],
             "confusedWith": { "Ä": 2 } }
    },
    "avatar": { "base": "bear_brown" },
    "rewards": {
      "coins": 42,
      "owned": ["hat_pirate", "glasses_sun"],
      "equipped": { "head": "hat_pirate", "face": "glasses_sun", "body": null, "back": null, "hand": null }
    }
  }]
}
```

---

## 12. Vaiheistus

**Vaihe 0 – Pohja (1 ilta):** Vite+TS-projekti, PWA-manifesti, GitHub Pages -deploy, äänen toisto + "Aloita"-nappi.

**Vaihe 1 – MVP (ydin):**
- Kirjainten päälle/pois-asetukset (kaikki kirjaimet, tallennus)
- Äänne → kirjain, yksi teema (merirosvo/ilmapallot)
- Kirjaimen valinta-algoritmi luvun 5 mukaan + yksikkötestit (varsinkin kovat rajat)
- Kuuntele uudelleen -nappi
- Kolikkopalkinto ja tilastojen tallennus (näkymä voi olla raaka)
- **Pieni avatar-kauppa:** yksi perushahmo, 4 slotia (pää, kasvot, vartalo, selkä), ~12–15 hassua esinettä, sovitus + vaatekaappi. Hahmo näkyy päävalikossa ja kierroksen lopun palkintoruudussa.

**Vaihe 2:** Tilastonäkymä, laajempi kauppa (lisää slotteja, lemmikit, efektit, värivalinnat), hahmo mukaan minipeleihin, 2–3 lisäteemaa (omenat, pahis, joulu).

**Vaihe 3:** Piirtotehtävä (omilla kirjainvalinnoilla ja ääriviivatilalla).

**Vaihe 4:** Karttaseikkailu napauta-ja-kävele, kausiteemat, äänitys sovelluksessa.

**Vaihe 5:** Tavut, pienet kirjaimet, mahdollinen pilvisynkronointi.

---

## 13. Avoimet kysymykset

1. **Äänet:** äänitetäänkö itse (suositus) vai haetaanko valmis paketti? Mitkä ääntämistavat (lyhyt/pitkä, tukivokaali sulkuäänteissä)?
2. Mikä on lapsen ikä/taso? Kuinka monta kirjainta on jo hallussa? (Vaikuttaa oletuskirjainjoukkoon ja vaihtoehtojen määrään.)
3. Laite: iPhone, Android vai tabletti? (Selainerot, tallennus ja ääni.)
4. Taiteellinen tyyli: itse piirretty, avoimen lisenssin kuvapaketti vai emoji-placeholderit aluksi? (Suositus: emoji/yksinkertainen SVG prototyyppiin, vaihda myöhemmin.)
5. Haluatko vanhempi­näkymän lukituksen (esim. pitkä painallus) vai pelkkä nappi asetuksiin?
6. Julkaistaanko repo julkisena vai yksityisenä? (Jos julkinen: äänitiedostot = oma lapsen/oma ääni → harkitse.)

---

## 14. Toteutushistoria

- **v0.1:** äänne → kirjain, merirosvo/ilmapallot, hahmokauppa, äänitys, tilastot, PWA.
- **v0.2:** lumiukkokenttä (talviteema), esimerkkisanat kirjaimille (vihjenappi + kysymys sanalla), omat palauteäänet (oikein / väärin / valmis), ilotulitusraketti (💎 100).
- **v0.3:** merirosvo putoaa mereen; palkintoefektit karkkisade (50 💎) ja disco (70 💎) ilotulitusraketin (100 💎) rinnalle.
- **v0.4:** joulukuusikenttä (kirves), ABC- ja kauppakuvakkeet + kenttävalikko, palkintojen hinnat asetuksiin, painallusanimaatiot ja nopeampi äänen toisto (äänet ladataan muistiin etukäteen).
- **v0.5:** hahmon muokkaus eriytetty omaan valikkoonsa (kuvake = pelaajan hahmo); kauppa vain ostamiseen.
- **v0.6:** saippuakuplakenttä, pimeä metsä -hiihtokenttä, kenttien automaattinen kierto (seuraava tarjotaan aina eri kuin edellinen).
