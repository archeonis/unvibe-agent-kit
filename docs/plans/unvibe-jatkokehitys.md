# Unvibe – nykyiset puutteet ja priorisoitu jatkokehitys

**26.12.2026 | Päivitetty arkkitehtuurin kehitysehdotus**

## 1. Lähtökohta ja rajaus

Tavoitteena on tuottaa käyttäjän intentiota vastaavia ohjelmistoja siten, että ratkaisun toimivuus voidaan arvioida mahdollisimman pitkälle ennen tuotantokoodin kirjoittamista. Spesifikaatio on suoritettava ratkaisumalli, ei vain jälkikäteisen testauksen lähde.

Tämä dokumentti perustuu edelliseen GitHub-katselmointiin, jonka vertailupiste oli [a6da87f](https://github.com/archeonis/unvibe-agent-kit/commit/a6da87f5a450afe6918e0d2ccd2b9fbfa3ad95ce). Uutta lähdekoodikatselmointia tai testiajoa ei ole tehty tätä dokumenttia varten. Havaitsematta jäänyt ominaisuus ei siten tarkoita varmasti puuttuvaa ominaisuutta.

**Sitova käyttäjän päätös:** oma mallintarkistin ja evaluaattori korvataan Leanilla. Tätä teknologiavalintaa ei avata uudelleen. Lean on kanoninen ulkoinen semantiikan evaluointi- ja todistuspalvelu. TLC ja Z3 voivat hoitaa erikoistuneita tarkistuksia. Alloyn poistaminen edellyttää, että kaikki sen käyttämät reitit on korvattu.

Käyttäjä määrittelee mallin, tyypit, väitteet, lemmat ja ympäristöskenaariot Unvibessa. Kernel johtaa niistä velvoitteet ja valitsee yhteensopivan integraation. Kielen kattavuus tarkoittaa, että jokaiselle hyvin muodostetun mallin soveltuvalle velvoitteelle on merkityksen säilyttävä reitti ulkoiseen tarkistukseen. Avoin todistus ja puuttuva käännös raportoidaan erikseen. [Todistusvelvoitekatalogi](08-verification-obligation-catalog.md)

### Valmiiden komponenttien ensisijaisuus

Käytä ensisijaisesti olemassa olevia Unviben komponentteja sekä valmiita
kirjastoja ja työkaluja, jotka täyttävät tehtävän semanttiset ja tekniset
vaatimukset. Yhdistä niitä tarvittaessa. Rajaa oma toteutus Unviben
vastuisiin, kuten .uv-mallin kääntämiseen, velvoitteiden reitittämiseen,
havaintojen sovittamiseen ja evidenssin käsittelyyn. Pidä työkalukohtaiset
riippuvuudet niitä käyttävissä plugineissa.

Jokaisessa toteutuskatselmoinnissa osoitetaan, mitä valmiita komponentteja
käytetään. Jos tarvitaan oma yleiskäyttöinen komponentti, dokumentoi
harkitut vaihtoehdot, vaatimus jota ne eivät yhdessäkään täytä, ja pienin
oma toteutus, jolla puute korjataan. Lisää hyväksymiskoe, joka todentaa
kyseisen vaatimuksen.

## 2. Nykytilan yhteenveto

| Alue | Edellisessä katselmoinnissa havaittu toteutus | Jäljellä oleva puute |
|---|---|---|
| Intentio | Päätösrekisteri ja evidenssilinkit | Linkki ei takaa semanttista vastaavuutta; kattavuus riippuu kirjatuista päätöksistä |
| Challenge | Rajattu kahden käyttäytymisen haku ja replay | Havaittava ero ja komentoketju valitaan eksplisiittisesti |
| Velvoitteet | Johdettuja konsistenssi-, konstruktiivisuus- ja käyttäytymisvelvoitteita | Opt-in-metadata, äärelliset populaatiot, puutteellinen automaatio |
| Z3 | Rajattu skalaarinen SMT-fragmentti | Yleiset relaatiot, kvantifiointi ja epälineaarisuus eivät kuulu tuettuun fragmenttiin |
| Alloy/TLC | Äärellinen relationaalinen ja temporaalinen tarkistus | Koko- ja tilaräjähdys; käännösten semanttinen luotettavuus |
| Lean | Rajattu kokonaislukutilan induktiopilotti ja osittainen referenssisemantiikka | Ei vielä koko kielen suoritettava semantiikka eikä yleinen mallintarkistin |
| SUT | Virtuaalinen kello, ympäristövalinnat, replay ja monitorointi | Adapterisidonnaisuus ja havaintojen mahdollinen puutteellisuus |
| Mutaatiot | Pieni kalibrointikoe | Ei yleistä mutaatiomoottoria eikä laajaa vaikuttavuusnäyttöä |
| Simulaatio | SUT:n kontrolloidut suoritukset ja mallien rajattu tutkiminen | Ei katselmoinnissa havaittua yleistä ennen koodia toimivaa kvantitatiivista simulaatiota |

## 3. Prioriteetit

| ID | Prioriteetti | Kehityskohde | Riippuvuus |
|---|---|---|---|
| D0 | P0 | Kernelin tietomalli, versioitu plugin-sopimus ja dynaaminen lataus | – |
| D1 | P0 | Lean-pohjainen kanoninen semantiikka koko kielelle ja stdlibille | D0 |
| D2 | P0 | Mallintarkistuksen migraatio ja evidenssisopimus | D1 |
| D3 | P0 | Intentio, velvoitekattavuus ja automaattinen haastaminen | D1. Valmistelu voi alkaa rinnakkain. |
| D4 | P0 | Ympäristötilakoneet, sessiotyypit sekä aika- ja resurssimallit | D0, D1:n semanttinen rajapinta |
| D5 | P0 | Diskreettitapahtumasimulaatio ennen koodia | D4, D1 |
| D6 | P1 | Ratkaisuvaihtoehtojen tutkiminen ja optimointi | D3, D5 |
| D7 | P1 | Simulaation ja toteutuksen konformanssi sekä kalibrointi | D5 |
| D8 | P1 | Evidenssin riittävyyden mutaatiotestaus ja Stryker | D2 ja D3. Simulaatiomutaatiot D5:n jälkeen. |
| D9 | P2 | Ajallinen ja probabilistinen formaali analyysi | D4, D5 |

P0 tarkoittaa seuraavan kehitysvaiheen ydinkyvykkyyttä. D3:n mallinnustyö ja D4:n ympäristömallit voidaan aloittaa Lean-rajapintojen määrittelyn rinnalla.

```mermaid
flowchart LR
  D0 --> D1
  D0 --> D4
  D1 --> D2
  D1 --> D3
  D1 -. Semanttinen rajapinta .-> D4
  D1 --> D5
  D4 --> D5
  D3 --> D6
  D5 --> D6
  D5 --> D7
  D2 --> D8
  D3 --> D8
  D5 -. Simulaatiomutaatiot .-> D8
  D4 --> D9
  D5 --> D9
```

## D0 – Kernelin tietomalli, plugin-rajapinta ja dynaaminen lataus

Kernel omistaa linkitettyjen julistusten identiteetit, velvoitteiden johtamisen, reitityksen ja evidenssin elinkaaren. Kernelin Node-moduuli löytää ja lataa pluginit dynaamisesti yhteisen plugin-sopimuksen kautta. Pluginsopimus on kernelille ja plugineille yhteinen riippuvuus. Plugin ei tarvitse kernelin toteutusta. Työkaluriippuvuudet, niiden asetukset ja formaatit kuuluvat integraatioihin. Kernelin lähdekoodi ja ajonaikaiset riippuvuudet ovat riippumattomia Leanista, Z3:sta, TLC:stä, Alloysta, fast-checkistä, Strykeristä ja DES-moottorista. Sama sääntö koskee epäsuoria riippuvuuksia, jotka vetäisivät työkalut mukaan kernelin mukana.

Selkeytä nykyistä `plugin-api`-pakettia yhdeksi versioiduksi TypeScript-sopimukseksi. Samat käsitteet kulkevat kernelin, pluginien, evidenssitallennuksen ja käyttöliittymien läpi.

| Käsite | Sisältö ja vastuu |
|---|---|
| `LinkedModel` | Linkitetyt .uv-julistukset, ratkaistut symboliviittaukset, lähdekohdat ja semanttinen identiteetti. Plugin saa alkuperäiseen väitteeseen johtavan muuttumattoman malliviitteen. |
| `VerificationObligation` | Velvoitteen tunniste, väitelaji, kohde, oletukset, riippuvuudet, johdetut osavelvoitteet ja semanttinen laajuus. Väitelajeihin kuuluvat esimerkiksi jäsenyys, konstruktiivisuus, invariantti ja toteutuksen vastaavuus. |
| `VerificationScope` | Linkitetyistä tyypeistä ja väitteestä johdettu koko laajuus tai käyttäjän erikseen pyytämä rajaus. Äärellinen carrier tai askelraja tarvitaan silloin, kun käyttäjä haluaa erikseen rajatun tarkistuksen. |
| `Capability` | Tuetut väitelajit, semanttiset fragmentit, laajuudet ja evidenssityypit. Kernel valitsee reitin sopivuuden ja luottamuspolitiikan perusteella. |
| `VerificationRequest` ja `CheckContext` | Pyyntö sisältää velvoitteen ja siihen sidotut syötteet. Ajokonteksti määrittää erikseen aikabudjetin, työrajan ja peruutuksen. |
| `VerificationResult` ja `Evidence` | Tulostila ja evidenssin laji erikseen. Määrittele omat muodot tarkistetulle todistukselle, solverin johtopäätökselle, kattavalle äärelliselle tulokselle, uusitulle vastaesimerkille, otannalle ja simulaatiolle. |

Pluginin minimisopimus ilmoittaa API-version ja kyvykkyydet, arvioi soveltuvuuden tiettyyn pyyntöön ja palauttaa tyypitetyn tuloksen. Työkalukohtainen käännös ja suoritus tapahtuvat pluginissa. Kernel vahvistaa tuloksen identiteetin ja hyväksyttävän evidenssitason. Väitteen ja sen evidenssin tyypit ovat eri asioita. Esimerkiksi rajattu MBT-tulos voi kertoa toteutuksen havaituista askelista ja jäädä voimassa, vaikka saman mallin askelrajaton invariantti vaatii vielä lemman.

### Ehdotus projektin rakenteeksi

Säilytä nykyiset julkiset paketit. Dynaaminen plugin-lataaja sijaitsee
moduulissa `kernel/src/node/plugin-loader/`. Varsinaiset pluginit ovat
erillisiä paketteja repon juuressa olevassa `plugins/`-hakemistossa.
Lisää plugin-paketit sitä mukaa kuin integraatiot toteutetaan.

```text
packages/
  language/         .uv-grammatiikka, parseri, AST, nimiensidonta ja stdlib
  plugin-api/       linkitetty tietomalli, velvoitteet, kyvykkyydet ja evidenssi
  sut-api/          SUT-istunnon ja havaintojen sopimus
  kernel/
    src/
      verification/ velvoitteiden johtaminen, reititys ja hyväksymissäännöt
      node/plugin-loader/ pluginien löytäminen ja dynaaminen lataus
  cli/              unvibe-komento sekä LSP- ja MCP-palvelimet
  agents/           agentit ja skillit
plugins/
  plugin-lean/      Lean-määrittelyt, evaluointipalvelu ja todistusten tarkistus
  plugin-z3/        Z3-käännös ja haku
  plugin-tlc/       TLC-käännös ja ajalliset tilamallit
  plugin-alloy/     olemassa olevat äärelliset reitit korvausporttiin asti
  plugin-typescript/ lähdekoodihavaintojen projektio
  plugin-fast-check/ PBT- ja MBT-otanta
  plugin-stryker/   toteutusmutaatiot ja .uv:sta johdettujen ajokokeiden kytkentä
  plugin-des/       diskreettitapahtuma-ajon sovitus
  plugin-pi-judge/  laadulliset havainnot
```

CLI, LSP ja MCP käyttävät samaa kernelin julkista rajapintaa. Kernelin
`src/node/plugin-loader/` lukee projektiasetukset ja löytää asennettujen pluginien
ilmoittamat kyvykkyydet pakettien metadataa lukemalla. Puhtaat
reititysfunktiot valitsevat velvoitteeseen sopivan kyvykkyyden. Lataaja
tarkistaa valitun paketin luottamuspolitiikan ennen dynaamista tuontia
ja validoi ladatun moduulin API-version ja kyvykkyydet `plugin-api`:n
sopimusta vasten ennen ajoa. Sama luottamuspolitiikka koskee CLI:tä, LSP:tä
ja MCP:tä.

`kernel` käyttää kielen syntaksia ja semantiikasta riippumattoman
`plugin-api`:n sopimusta. Pluginit käyttävät julkisia sopimuksia ja
omia työkalujaan. Tarvittaessa `sut-api` liittää toteutuksen
havaintorajapintaan. Pluginien työkaluriippuvuudet kuuluvat niiden omiin
paketteihin. Jos nykyinen `plugin-api` tarvitsee
`language`-paketista tietotyyppejä, pidä riippuvuus tyyppitasolla ja
ajonaikainen sopimus riippumattomana evaluointitoteutuksesta.

Puhdas asennus voi käyttää parseria, nimiensidontaa ja muita käytettävissä
olevia toimintoja ennen ulkoisen työkalun asennusta. Työkalua vaativalla
reitillä puuttuva integraatio näkyy täsmällisenä diagnostiikkana
ja jättää velvoitteen avoimeksi.

### Funktionaalinen TypeScript-toteutus

Toteuta uusi TypeScript-koodi funktionaalisella tyylillä kernelissä,
plugin-sopimuksessa ja integraatioissa. Määrittele tietomallit ja
rajapintasopimukset `type`-aliaksina. Käytä lukutilaisia tietueita ja
tunnisteellisia unionityyppejä esimerkiksi velvoitteiden, tapahtumien ja
tulosten esittämiseen. Koosta toiminnallisuus moduuleista, funktioista ja
tarvittaessa funktioita palauttavista tehtaista. Uusissa omissa
TypeScript-toteutuksissa jätetään pois `interface`- ja `class`-määrittelyt.

Pidä velvoitteiden johtaminen ja reitin valinta puhtaina funktioina. Anna
tarvittavat syötteet, riippuvuudet ja tila parametreina. Mallinna tilan
muutokset eksplisiittisinä siirtyminä. Esimerkiksi DES:n yksittäinen
siirtymä palauttaa seuraavan tilan ja syntyneet havainnot. Kernelin Node-moduuli rajaa konfiguraation ja tiedostojen luvun sekä
dynaamisen tuonnin. Pluginit käsittelevät ulkoisten työkalujen prosessit,
kellot ja istunnot. Ulkoisen kirjaston luokkapohjainen API voidaan
sovittaa Unviben funktiosopimukseen adapterissa.

**Hyväksymiskriteerit**

- Kernelin riippuvuustesti tarkistaa suorat ja epäsuorat riippuvuudet.
  Puhdas asennus rakentaa kernelin ja muodostaa velvoitteet ilman yhtäkään
  ulkoista todistinta, testimoottoria tai plugin-pakettia.
- Asennettava testiplugin otetaan käyttöön projektiasetuksilla ilman
  kernelin koodimuutosta. Testi osoittaa, että kyvykkyyksien listaus
  onnistuu suorittamatta pluginien moduuleja ja että kernel lataa ja ajaa
  vain valitun, sallitun pluginin. Testi varmistaa myös, että kielletyn
  pluginin moduulia ei suoriteta ja että puuttuva plugin jättää velvoitteen
  avoimeksi diagnostiikan kera.
- CLI, LSP ja MCP käyttävät samoja velvoite- ja evidenssityyppejä. Tuntematon sopimusversio, ristiriitainen kyvykkyys ja väärän lajin evidenssi tunnistetaan.
- Rajaton ja tyyppimäärittelyssään rajattu väite säilyttävät omat kohdejoukkonsa ilman erillistä scope- tai carrier-määrittelyä. Erikseen rajatun tarkistuksen tulos ei kuittaa laajempaa velvoitetta. Aikabudjetin muutos ei muuta väitteen kohdejoukkoa.
- Uusi toteutus jo tunnetulle väitelajille voidaan ottaa käyttöön rekisteröimällä plugin. Väitelajin laajennus määrittelee myös sen semantiikan, johdon ja hyväksyttävän evidenssin.
- TypeScriptin syntaksipuuhun perustuva tarkistus tunnistaa uuden oman
  `interface`-määrittelyn, `class`-määrittelyn ja luokkalausekkeen.
  Hyväksymisfixture käyttää `type`-aliasta ja moduulifunktioita. Testi
  osoittaa myös, että velvoitteiden johtaminen ja reitin valinta antavat
  samoilla syötteillä saman tuloksen muuttamatta syötettyä mallia.

[Nykyiset mallintarkistuksen TypeScript-tyypit](../../packages/plugin-api/model-check.d.mts)

## 4. D1 – Lean-pohjainen suoritettava semantiikka

**Puute:** nykyinen rajattu Lean-pilotti ei korvaa evaluaattoria. Kahden normatiivisen semantiikan ylläpito altistaa eroille erityisesti määrittelemättömyydessä, jäsenyydessä ja riippuvissa tyypeissä.

**Ratkaisu:** määrittele Leanissa descriptorit, termit, ympäristöt, membership, point-arvot, Strong Kleene -totuusalueet, inkluusio, riippuvat perheet, Quote/El ja universumitasot. Erota suoritettava evaluointi propositionaalisesta semantiikasta. Todista tuetulle fragmentille evaluaattorin soundness suhteessa denotaatioon; completeness vain silloin, kun päätettävyys ja oletukset sallivat. Mallinna rekursio, terminointi ja resurssirajat eksplisiittisesti. Lean ei tee mielivaltaisesta predikaatista automaattisesti päätettävää.

### Semantiikan omistajuus

Parseri tuottaa AST:n ja nimiensidonta ratkaisee moduulit, viittaukset ja
lähdekohdat. Linkitetty AST on tässä vaiheessa tulkittava kuvaus
mallista. Lean-integraatio vastaa semanttisista ratkaisuista, kuten
riippuvan tyypin jäsenyydestä, universumitasojen semanttisista ehdoista,
määrittelemättömyydestä, lausekkeiden evaluoinnista ja alkutilan
hyväksyttävyydestä. Kernel johtaa velvoitteita linkitettyjen julistusten
ja rajapinnan kautta saatavien semanttisten tulosten perusteella.
Käännös Leanille tehdään pluginissa. Käyttäjä kirjoittaa mallin ja
tukilemmat .uv:lla.

Aja korvattavat reitit migraation aikana rinnakkain vertailutesteissä.
Luokittele erot semantiikkaviitteen perusteella ja dokumentoi
hyväksytyt tarkoitukselliset muutokset. Kunkin tuotantoreitin
semanttinen ratkaisu tulee yhdestä kanonisesta palvelusta.

### Standardikirjaston natiivi semantiikka

Kaikki julkaistut stdlib-moduulit kuuluvat kanonisen .uv-semantiikan
piiriin. Tavalliset .uv-määrittelyt linkitetään ja käännetään Leanille
samojen sääntöjen mukaan kuin käyttäjän omat määrittelyt. Jokaiselle
stdlibin käyttämälle kieliprimitiiville määritellään kanoninen merkitys,
mukaan lukien osittaisten operaatioiden määrittelyehdot. Pluginien
tuottamat havainnot syötetään malliin tyypitettyinä .uv-arvoina. Esimerkiksi
AST-säännön tai laadullisen väitteen tulkinta kuuluu .uv-semanttiikkaan,
kun taas lähdekoodin lukeminen tai laadullisen havainnon hankkiminen
kuuluu pluginille. Ulkoisen havainnon puuttumisella on oma tilansa.

Natiivi semanttinen tuki kattaa tyyppien muodostamisen, jäsenyyden,
määritelmien tulkinnan ja soveltuvien todistusvelvoitteiden johtamisen.
Päätettävät tapaukset voidaan evaluoida. Muissa tapauksissa
propositionaalinen merkitys säilyy ja velvoite voidaan ohjata
todistusreitille. Todistamatta jäänyt väite voi jäädä avoimeksi.
Semanttisen käännöksen puute on kattavuusvirhe.

**Hyväksymiskriteerit:**
- CI johtaa moduuli- ja vientiluettelon julkaistavasta
  `packages/language/stdlib`-hakemistosta ja vertaa sitä
  [stdlibin verifiointi-inventaarioon](../../packages/language/reference/stdlib-verification-inventory.json).
  Jokainen julkinen tyyppi, määrittely ja väite linkitetään tavallisen
  .uv-importin kautta ja saa kanonisen semanttisen käännöksen. Puuttuva
  moduuli, vienti, kieliprimitiivi tai käännös kaataa tarkistuksen.
- Jokaiselle viennille on sen lajiin sopiva semanttinen hyväksymiskoe.
  Tyypeille testataan jäsenyys ja sen ulkopuolelle jäävä arvo, kun
  vastaavat tapaukset ovat mahdollisia. Määrittelyille testataan tulos
  ja soveltuvat raja- ja määrittelemättömyystapaukset. Väitteille
  tarkistetaan johdettu velvoite ja sille kuuluva todistusreitti.
  Havainnoista riippuvat määrittelyt testataan tyypitetyllä
  havaintoaineistolla sekä puuttuvan havainnon tapauksella.
- Puhdas pakettiasennus läpäisee koko stdlib-inventaarion kanonisen
  semantiikan kautta. Vanhan evaluaattorin poistaminen edellyttää tätä
  tarkistusta. Pelkkä importin onnistuminen ei täytä hyväksymiskriteeriä.
- Nykyisen tuetun kielifragmentin regressiot ajetaan vanhalla ja uudella toteutuksella; kaikki erot luokitellaan ja hyväksytään ennen vanhan evaluaattorin poistamista.
- Tarkat kokonaisluvut, osittaisuus, tuntematon totuus, rakenteellinen ja ekstensionaalinen yhtäsuuruus eivät sekoitu.
- Riippuvat tyypit, Quote/El, universumit ja rekursio saavat käännössäännöt ja testit. Dokumentoi välivaiheiden fragmentit. Valmiissa reitissä hyvin muodostettu väite saa velvoitteen riippumatta siitä, ratkeaako se automaattisesti.
- Timeout, määrittelemättömyys, tukematon ilmaisu ja refutaatio ovat eri tuloksia.
- Käännös, Lean-versio, oletukset ja semantiikkaversio sidotaan evidenssiin.

## 5. D2 – Ulkoiset mallintarkistimet ja Lean-todistukset

**Puute:** Lean on todistusavustin, ei sellaisenaan TLC:n kaltainen valmis mallintarkistin. Nykyisen oman mallintarkistimen poistaminen ilman vastaavia kyvykkyyksiä voi heikentää vastaesimerkkien löytämistä.

**Ratkaisu:** määrittele yhteinen tilasiirtymäsemantiikka Leanissa ja käytä ulkoisia työkaluja hakuun. TLC tarkistaa äärellisiä ja ajallisia tilamalleja. Z3 hakee todistajia ja vastaesimerkkejä tuetuilta skalaarisilta ja relaatioreiteiltä. Lean tarkistaa palautettuja todistajia, sertifikaatteja ja yleisiä todistuksia samasta .uv-velvoitteesta. Hyväksytty solverin johtopäätös ja Leanin tarkistama todistus saavat erillisen evidenssityypin. Kernel voi johtaa ja järjestää osavelvoitteet. Haku-, evaluointi- ja todistusalgoritmit suoritetaan plugineissa.

**Hyväksymiskriteerit:**
- Inhabitation, inclusion, constructivity, reachability, safety, deadlock, liveness ja refinement saavat kattavuusmatriisin vanhaan toteutukseen verrattuna.
- Äärellisen graafin täydellinen tutkiminen erotetaan syvyysrajatusta hausta; fairness ja ympäristöoletukset näkyvät tuloksissa.
- Vastaesimerkit voidaan tarkistaa kanonista semantiikkaa vasten ja käyttää myöhemmin SUT-testeissä.
- Lean-todistukset tarkistetaan ilman hyväksymättömiä aksioomia tai sorry-todisteita. Ulkoiset solveritulokset merkitään erikseen.
- Vanha oma tarkistin poistetaan vasta, kun tarvittavat kyvykkyydet on korvattu ja suorituskyky mitattu. Ulkoisten backendien poistamisesta päätetään erikseen.

### Pluginin evidenssin hyväksyminen

Plugin palauttaa tarkistuskandidaatin ja evidenssin alkuperän.
Kernel varmistaa sopimusversion, tuloksen rakenteen, linkitetyn
väitteen identiteetin, scopen, oletukset ja hyväksyttävän evidenssitason.
Oleelliset identiteetit sisältävät myös semantiikka- ja käännösversion
sekä soveltuvissa reiteissä toteutuksen ja havaintoprofiilin. Tarkista
sisältö rekisteröidyllä, luottamuspolitiikan hyväksymällä reitillä.
Lean tarkistaa palautetut arvot, polut ja muodolliset todistukset
alkuperäistä .uv-velvoitetta vasten. Tallennettu solverin johtopäätös
säilyttää oman evidenssilajinsa ja käännökseen liittyvän luottamusperustansa.

Hyväksymiskokeessa sama reitti tunnistaa kelvollisen todistajan,
muutetun vastaesimerkin ja väärän laajuuden. Pelkkä pluginin ilmoittama
onnistumistila ilman vaadittua evidenssiä jättää velvoitteen avoimeksi
tai tuottaa virheellisen evidenssin diagnostiikan.

### .uv-lemmojen viittaaminen

Lemma on .uv:ssa nimetty totuusväite, jolle on oma tarkistusvelvoite.
Lisää deklaratiivinen tapa liittää tällaisen lemman viittaus toiseen
nimettyyn velvoitteeseen tai sen johdettuun osavelvoitteeseen. Lukitse
julkaisuehtona sidonnan merkitys ja vasta sitten syntaksi.
Resolvoi viittaus linkitetyssä mallissa ja tarkista lemman väite,
argumenttien sovitus, oletukset ja laajuus. Kernel seuraa
riippuvuuksia ja evidenssin tuoreutta. Ulkoinen todistuspalvelu
tarkistaa, kuinka lemma tukee alkuperäistä osavelvoitetta.

Hyväksymiskokeessa sama lemma kuittaa soveltuvan säilyvyysvelvoitteen.
Vanha malliversio, riittämättömät oletukset, liian kapea carrier ja
kehäriippuvuus saavat erilliset diagnoosit. Äärellisellä carrierilla
tarkistettu lemma kuuluu vain sen kattamiin johtopäätöksiin.

## 6. D3 – Intentio ja spesifikaation haastaminen

**Puute:** ristiriidaton ja konstruktiivinen malli voi silti sallia käyttäjän intentiota rikkovan toiminnan. Nykyinen challenge tarvitsee valmiiksi valitun havaittavan eron.

**Ratkaisu:** johda ehdokkaita julkisista operaatioista, tilasiirtymistä, oikeuksista, virhetuloksista ja laatuvaatimuksista. Etsi sekä liian sallivia että liian rajoittavia malleja riippumattomien hyväksymisskenaarioiden avulla. Johda velvoitteet .uv-tyypeistä ja väitteistä samoin säännöin sekä standardikirjastolle että käyttäjän malleille. Merkitse tietoisesti delegoidut päätökset. Älä tulkitse kaikkea epädeterminismiä virheeksi.

**Hyväksymiskriteerit:**
- Puuttuva vaatimus, vastakkainen sääntö ja perusteeton rajoite havaitaan erillisissä sokkotapauksissa.
- Agentti esittää lyhyet erottele­vat tapahtumaketjut ja pyytää päätöstä vain käyttäjälle merkityksellisistä eroista.
- Jokaisesta vahvistetusta päätöksestä näkyy normatiivinen määrittely, semanttinen katselmointi, velvoitteet ja evidenssin rajat.
- Avoin päätös, perusteltu poikkeus ja vanhentunut evidenssi eivät näyttäydy hyväksyttynä vaatimuksena.

## 7. D4 – Laatuattribuutit ja ympäristömallit

**Puute:** looginen toimivuus ei kerro, riittääkö kapasiteetti, kuinka kauan palautuminen kestää tai miten kuormitus vaikuttaa palvelutasoon.

**Ratkaisu:** diskretoi ympäristön ilmiöt .uv:ssa omiksi tilakoneikseen. Kuormageneraattori, jono, verkkoyhteys, työntekijä, levy tai ulkoinen palvelu saa oman tilansa, tapahtumansa ja sallitut siirtymänsä. Kirjastoissa määritellään ajan, resurssien, kuormituksen, häiriöiden, jakaumien ja mittareiden mallinnukseen tarvittavat käsitteet. Pidä ne erillään kielen semanttisesta ytimestä.

**Kytke ympäristö ja järjestelmä sessiotyypeillä.** Tilakone kuvaa, mitä ilmiö voi tehdä. Sessiotyyppi määrittää osapuolet, viestit, suunnat, viestijärjestyksen ja mahdolliset vaihtoehdot. Esimerkiksi verkkoyhteyden tilat voivat olla normaali, hidas ja poissa käytöstä. Sessiosta järjestelmä havaitsee toimituksen, vastauksen tai aikakatkaisun. Verkon sisäinen tila näkyy järjestelmälle vain, jos rajapinta tarjoaa havainnon. Sama ympäristömalli voidaan liittää eri järjestelmämalleihin, kun niiden sessiot ovat yhteensopivat.

Erota normatiiviset tavoitteet, ympäristöoletukset ja suunnitteluratkaisun parametrit. Mallinna esimerkiksi p99-latenssi, läpimeno, RTO, RPO, saatavuus ja kustannus täsmällisine mittausikkunoineen.

**Hyväksymiskriteerit**

- Samat .uv-ympäristötilakoneet kytketään kahteen järjestelmämalliin sessiotyyppien kautta. Virheellinen suunta, payload tai tapahtumajärjestys tuottaa erillisen yhteensopivuusvirheen.
- Muutetun ympäristötilan vaikutus näkyy vain session sallimien havaintojen kautta. Diskretoinnin luokat, rajat ja siirtymien ehdot näkyvät mallissa.
- Jokaisella laatuväitteellä on yksikkö, populaatio, mittausikkuna, kuormitus, ympäristö, hyväksymisraja ja evidenssivaatimus. Tuntemattoman parametrin vaihteluväli ja alkuperä kirjataan näkyviin.

## 8. D5 – Diskreettitapahtumasimulaatio

**Puute:** nykyinen kontrolloitu SUT-suoritus tarvitsee toteutuksen. Ratkaisua ei vielä voida yleisesti arvioida kvantitatiivisesti pelkästä spesifikaatiosta.

**Ratkaisu:** aja järjestelmän ja ympäristön .uv-tilakoneista koostettu malli virtuaalisessa ajassa. Behavior, Session ja Composition antavat sille sallitut siirtymät, rajapinnat ja kytkennät. Lean-integraatio evaluoi sallitut siirtymät ja tarkistaa syntyvän jäljen.

DES-plugin sovittaa valmiin simulaatiomoottorin tai valmiit osat .uv:n sessioihin ja tilakoneisiin. Arvioi erikseen tapahtumajono, virtuaalikello, samanaikaisten tapahtumien ajoitus, siemennetty otanta ja mittarit. Toteuta itse vain ne osat, joille valmiit vaihtoehdot eivät täytä mallin suoritus- ja uusintavaatimuksia. Palveluaika, saapumisprosessi, timeout, retry ja häiriöt tulevat .uv-mallista. Ajoituksessa tehty valinta kohdistuu mallin sallimaan tapahtumaan, ja se tallennetaan uusintaa varten. Sama .uv-semanttiikka ohjaa sekä simulaatiota että muita tarkistuksia.

### Tapahtumien valinta ja samanaikaisuus

Erottele .uv-mallissa määritellyt jakaumat, sessioiden vaatima järjestys
ja simulaatiokokeen ajoituspolitiikka. Mallista tulevat esimerkiksi
palveluaikojen jakauma ja viestien järjestystä koskevat ehdot. Ajoituspolitiikka
ratkaisee vain mallin sallimien samanaikaisten tapahtumien käsittelyn.
Jos järjestys kuuluu varsinaiseen vaatimukseen, ilmaise se mallissa.
Muussa tapauksessa nimeä kokeessa sovellettava järjestys tai vertaile
sallittuja vaihtoehtoja.

Hyväksymiskokeessa vastaus ja aikakatkaisu osuvat samaan virtuaaliaikaan.
Mallin määräämä järjestys säilyy ajossa. Kun malli sallii molemmat
järjestykset, kumpikin voidaan ajaa ja niiden erilaiset tulokset raportoida.
Uusinta palauttaa alkuperäisen valinnan, järjestyksen ja ajoituspolitiikan.

**Evidenssi:** tallenna mallin identiteetti, parametrit, jakaumat,
siemenet, ajoituspolitiikka ja valittu tapahtumajärjestys sekä
horisontti, warm-up, toistot, mittarit ja epävarmuus. Erota simuloitu tulos todellisesta mittauksesta ja formaalista todistuksesta. Tilastollinen luottamusväli ei poista väärän mallin riskiä.

**Hyväksymiskriteerit:**
- Sama linkitetty malli, skenaario ja siemen tuottavat toistettavan tapahtumaketjun. Uusinta tarkistaa myös samanaikaisten tapahtumien järjestyksen. Lean-reitti tarkistaa jokaisen siirtymän ja sessiotyyppien vaatiman viestijärjestyksen.
- Tapahtumien valinta, simulointihorisontti ja siemen kirjataan kokeen parametreiksi. Samasta mallista muodostettu formaali väite säilyttää sille johdetun laajuuden.
- Tunnetun jonotusmallin tulokset vastaavat analyyttista vertailuarvoa ennalta sovitulla toleranssilla.
- Ylikuormitus, kuormituspiikki, riippuvuuden hidastuminen ja kaatuminen tuottavat odotetut erot ilman SUT-koodia.
- Simulaatio raportoi keskeneräiset ajot ja sensuroituneet vasteajat eikä jätä epäonnistuneita pyyntöjä huomaamatta pois latenssitilastoista.
- Tallennettu ongelmatapaus voidaan toistaa ja käyttää suunnitelman korjaamiseen.

## 9. D6 – Design Space Exploration

**Puute:** yksittäisen mallin verifiointi ei auta valitsemaan useista hyväksyttävistä arkkitehtuureista.

**Ratkaisu:** määrittele vaihtoehdot saman abstraktin intentiomallin refinementeina. Sulje formaalisti virheelliset vaihtoehdot pois; simuloi jäljelle jäävät yhteisillä skenaarioilla. Käytä kovia vaatimuksia ja erillisiä optimointitavoitteita. Esitä Pareto-rintama, herkkyysanalyysi ja päätöksen perustelut. Älä optimoi pelkkää oletettua keskiarvoa.

**Hyväksymiskriteerit:** vähintään kolme vaihtoehtoa arvioidaan samalla kuormalla ja häiriömallilla. Virheellinen vaihtoehto hylätään, liian kallis tai hidas tunnistetaan, ja valinnan muuttuminen epävarmojen parametrien mukana raportoidaan. Agentti ei muuta käyttäjän vaatimuksia optimoinnin helpottamiseksi.

## 10. D7 – Toteutuksen konformanssi ja kalibrointi

**Puute:** toimiva simulaatio ei todista toteutuksen toimivuutta; puutteellinen observation-adapteri voi piilottaa virheitä.

**Ratkaisu:** käytä samoja mallista johdettuja tapahtumaketjuja MBT/PBT:ssä, fault injectionissa ja runtime-monitoroinnissa. Aja DES:stä valittu jälki samaa .uv-refinementia käyttävää domain-, application- tai HTTP-profiilia vasten. Havaintoadapteri kirjaa ulkoiset viestit ja vertailussa tarvittavan tilan. Mittaa todelliset palveluajat ja resurssit, vertaa niitä simulaatio-oletuksiin ja kalibroi parametrit versionoidusti. Säilytä erillinen holdout-kuorma kalibroinnin arviointiin. Tarkista havaintojen kattavuus ja gluing-relaation erottelukyky.

**Hyväksymiskriteerit:** simulaation löytämä häiriö toistetaan toteutuksessa tai sen toistamattomuus selitetään. Kalibroinnin jälkeen ennustevirhe raportoidaan riippumattomalla aineistolla. Puuttuva havainto jättää väitteen avoimeksi. Mallin ja toteutuksen evidenssi pysyvät erillisinä.

## 11. D8 – Evidenssin riittävyyden arviointi

**Puute:** edellisen katselmoinnin mutaatiokoe oli pieni (5/6 havaittua ei-ekvivalenttia mutaatiota), eikä osoita yleistä kattavuutta.

**Ratkaisu:** automatisoi semanttiset mutaatiot (oikeusraja, vertailuoperaattori, tilasiirtymä, timeout, retry, resurssiraja) sekä toteutusmutaatiot. Käytä Strykeria TypeScript-toteutuksen mutanttien luontiin, eristykseen ja ajoon. Stryker ajaa Unvibe-ajurin kautta samasta .uv-mallista johdetut testit. .uv-speksin mutaatiot tarvitsevat oman mutaatiolähteen. Käytä riippumattomasti vahvistettuja hyväksymisoraakkeleita. Arvioi myös simulaatiomallin kyky havaita suunnitteluvirheitä. Älä laske timeoutia tai rikkinäistä testiasennusta havaituksi virheeksi.

**Hyväksymiskriteerit:** raportoi havaitut, selviytyneet, ekvivalentit ja ratkaisemattomat mutaatiot erikseen. Vertaa samalla siemenellä, alkudatalla, syöteaineistolla ja budjetilla. Strykerin ajama mutantti luokitellaan havaituksi, kun sopimusrikkomus voidaan toistaa. Jokaiselle kriittiselle selviytyjälle määritellään jatkotutkimus. Pisteet kuvaavat vain valittua mutaatiojoukkoa.

## 12. D9 – Ajallinen ja probabilistinen formaali analyysi

**Puute:** DES ei osoita kaikkien sallittujen ajoitusten turvallisuutta eikä harvinaisten häiriöiden todennäköisyyttä luotettavasti pienellä otoksella.

**Ratkaisu:** arvioi ajallisen automaattimallin ja probabilistisen mallintarkistuksen tarve vasta DES-pilotin jälkeen. UPPAAL-, PRISM- tai Storm-tyyppiset backendit ovat ehdokkaita; Leanissa voidaan todistaa valittuja aika- ja todennäköisyysominaisuuksia, mutta kokonaisen erikoistuneen ratkaisijan rakentamista ei oleteta tarpeelliseksi. Mallin jakaumat ja ympäristöoletukset on perusteltava.

**Hyväksymiskriteerit:** valittu menetelmä ratkaisee vähintään yhden kriittisen väitteen, jota DES ei riittävästi ratkaise. Tuloksen semanttinen vastaavuus, rajat ja kustannus dokumentoidaan.

## 13. Ensimmäinen läpileikkaava pilotti

Käytä asynkronista Assessment-tyyppistä protokollaa: pyynnön vastaanotto, pysyvä tallennus, käsittely, kuittaus ja retry. Vertaa yhtä käsittelijää, rinnakkaisia käsittelijöitä ja rajattua jonoa/backpressurea. Mallinna kaksoisviestit, väärä järjestys, riippuvuuden hidastuminen ja kaatuminen. Aseta käyttäjän vahvistamat turvallisuus- ja palvelutasovaatimukset ennen kokeen suorittamista.

1. Lean-semantiikka suorittaa mallin ja tarkistaa loogiset ominaisuudet.
2. DES löytää kapasiteetti- ja palautumisongelmia ennen tuotantokoodia.
3. Agentti korjaa mallin ja vertailee vaihtoehtoja.
4. Toteutetaan valittu ratkaisu ja toistetaan mallista johdetut testit.
5. Verrataan ennustetta mittauksiin ja raportoidaan väärät hyväksynnät, väärät hylkäykset, avoimet tulokset, kustannukset ja läpimenoaika.

Käytä vertailuryhmänä nykyistä verifiointiprosessia ilman DES:ää. Lukitse arviointitapaukset, budjetit ja hyväksymisrajat etukäteen. Älä väitä vaikuttavuuden parantuneen ennen mittauksia.

## 14. Tavoitearkkitehtuuri ja etenemisportit


### Unviben oma .uv-sopimus

[Tavoitejärjestelmän .uv-malli](../../spec/system.uv) kokoaa seitsemän
näkymää. Sopimus kuvaa tämän suunnitelman tavoitetta. Repon nykyisen
toteutuksen valikoidut julistukset säilyvät hakemistoissa `spec/kernel/`
ja `spec/check/`.

| Malli | Todennettava vastuu |
|---|---|
| [Arkkitehtuuri](../../spec/system/architecture.uv) | Kernelin transitiivinen riippumattomuus työkaluista, plugin-API:n käyttö ja yhteinen kernel |
| [Kieli ja stdlib](../../spec/system/language.uv) | Muodostus, jäsenyys, tulkinta, tulosten erottelu ja paketoitujen vientien kattavuus |
| [Verifiointi](../../spec/system/verification.uv) | Velvoitteet, scope, kyvykkyydet, evidenssi, ajovalinta ja uusinnan identiteetti |
| [Ajon tilakone](../../spec/system/run.uv) | Pluginin valinta ja lataus, tuloksen tarkistus, keskeytys ja päättyvät tilat |
| [Toteutuksen vastaavuus](../../spec/system/conformance.uv) | SUT-profiili, alkutila ja palautus, generoidut syötteet, sallitut havainnot ja mutaatiot |
| [Simulaatio](../../spec/system/simulation.uv) | Ympäristöroolit, sessioiden viestit, virtuaaliaika, tapahtumavalinta ja uusinta |
| [Työtila ja käyttöpinnat](../../spec/system/workspace.uv) | Intentiojäljet, muutosten kohdistus, generointi, vaihtoehtojen vertailu ja CLI/LSP/MCP-tulosten vastaavuus |

Kieli- ja stdlib-malli kuvaa verifiointipalvelun havaittavat ratkaisut
ja kattavuuden. Kielioperaatioiden normatiiviset merkitykset tulevat
kielireferenssistä ja kanonisesta semantiikasta. Mallissa tunnisteet
edustavat esimerkiksi linkitettyjä malleja ja semanttisia arvoja.
Arkkitehtuurigraafi kuvaa loogisia vastuita. Toteutustarkistus edellyttää
kattavaa projektiota todellisista paketointi- ja lähdekoodihavainnoista.

[Kielen hyväksymiskokeissa](../../packages/language/tests/system-specification.test.ts)
odotetut tulokset annetaan käsin. Ne tarkistavat muun muassa kielletyn
riippuvuuden, epäluotetun pluginin, väärän laajuuden evidenssin ja
mallin vastaisen pohjadatan. Tavoitekoodin myöhemmät refinementit
kytkevät sopimukset havaintoihin ja tarkistavat toteutuksen vastaavuuden.
Pluginin väite kanonisesta hyväksynnästä tai sessioyhteensopivuudesta
edellyttää riippumatonta tarkistusta kyseisellä verifiointireitillä.

```text
Käyttäjän intentio → .uv-järjestelmämalli ja ympäristötilakoneet
                                         ↓ sessiotyypit kytkevät osapuolet
                              kernelin linkitetty malli ja velvoitteet
                                         ↓ versioitu TypeScript-sopimus
              ├─ Lean: kanoninen semantiikka ja todistusten tarkistus
              ├─ TLC / Z3 / Alloy: mallintarkistus ja haku
              ├─ DES: virtuaaliaika, kokeet ja vaihtoehtojen vertailu
              └─ fast-check / Stryker: toteutuksen testaus ja mutaatiot
                                         ↓
                          tyypitetty evidenssi, uusinta ja kalibrointi
```

- **Portti A:** kernelin riippumattomuus ja plugin-sopimus on todennettu. Semanttinen migraatio ja regressiopariteetti on hyväksytty koko julkaistulle kieliversiolle.
- **Portti B:** mallintarkistuskyvykkyydet korvattu ilman hiljaista kattavuuden menetystä.
- **Portti C:** sessioilla kytkettyjen ympäristötilakoneiden ja järjestelmämallin simulaatio löytää ennalta määritellyt suunnitteluvirheet ennen toteutusta.
- **Portti D:** vaihtoehtojen vertailu ja riippumaton toteutuskoe osoittavat mitattavan hyödyn.

Evidenssin yhteinen sopimus kattaa väitteen, mallin ja artefaktin identiteetit, menetelmän, oletukset, scopen, tuloksen, toistettavuuden ja epävarmuuden. Lean-todistus, luotetun solverin johtopäätös, äärellinen kattava tarkistus, simulaatio ja empiirinen havainto eivät ole keskenään samanarvoisia.

### CLI:n, LSP:n ja MCP:n yhteensopivuusportti

Käyttöpisteiden julkiset sopimukset säilyvät sisäisen toteutuksen
vaihdossa. Lukitse ennen migraatiota vertailutapaukset nykyisille
komennoille, protokollatoiminnoille, projektiasetuksille,
diagnostiikalle ja koneluettaville tuloksille. Kirjaa hyväksytyt
muutokset rajapintasopimukseen ja lisää niille migraatiotesti.

| Käyttöpiste | Hyväksymiskoe nykyisellä julkisella rajapinnalla |
|---|---|
| **CLI** | Käytä asennettua `unvibe`-komentoa validointiin ja verifiointiin. Tarkista velvoitteiden listaus ja valinta, `--changed`-ajovalinta, poistumiskoodit, JSON-tulokset sekä PBT-, MBT- ja mallievidenssin tuetut uusintapolut. |
| **LSP** | Käynnistä asennettu `unvibe lsp`. Tarkista diagnostiikan sijainnit, dokumenttisymbolit ja määritelmään siirtyminen. Testaa tallentamattoman tiedoston ja sen importin muutos sekä vastaus, kun ulkoinen semantiikkatyökalu puuttuu. |
| **MCP** | Käynnistä asennettu `unvibe mcp` stdio-yhteydellä. Tarkista `unvibe_validate` sekä erikseen käyttöön otettavat `unvibe_obligations_list` ja `unvibe_obligations_status`. Varmenna työkaluargumentit, lähdeviitteet ja tulosten skeemat. Listaus ja tilakysely säilyttävät evidenssitiedoston sisällön. |

Käytä vähintään yhtä samaa linkitettyä testiprojektia kaikissa kolmessa
käyttöpisteessä. Vertaa niiden yhteisesti raportoimia mallin ja
velvoitteiden identiteettejä ja diagnostiikkaa soveltuvissa tapauksissa.
Aja vertailu puhtaista paketeista, nykyisen tuotantoreitin vertailuarvoja
vasten. Puuttuva tai epäonnistunut plugin näkyy diagnostiikkana niillä
reiteillä, joilla pluginia tarvitaan.

### Vanhan evaluaattorin poistoehto

Ylläpidä migraatiossa inventaariota vanhan evaluaattorin ja sisäisen
mallintarkistimen tuotantokutsujista. Kirjaa jokaiselle kutsupolulle
korvaava julkinen käyttöpiste, taustareitti ja hyväksymiskoe. Sisällytä
CLI, LSP, MCP, PBT, MBT, havainnointi, staattinen verifiointi ja evidenssin
uusinta. Vanha toteutus voi palvella vertailutestejä migraation aikana.

Hyväksy poisto, kun riippuvuustarkistus osoittaa, että vanha toteutus
puuttuu jakelusta, ja kaikki nimetyt kokeet läpäisevät samalla
puhtaalla pakettiasennuksella. Aja myös puuttuvan työkalun, aikakatkaisun
ja vanhentuneen evidenssin kokeet ilman vanhaa varareittiä. Säilytä
uusinta yhteensopivalle evidenssille. Jos mallin tai semantiikan versio
vaatii uuden ajon, ilmoita se eksplisiittisesti ennen tuloksen
hyväksymistä.

## 15. Lähteet ja avoimet päätökset

Edellisen katselmoinnin lähteet (commit a6da87f): [kehityssuunnitelmat](https://github.com/archeonis/unvibe-agent-kit/tree/a6da87f5a450afe6918e0d2ccd2b9fbfa3ad95ce/docs/plans), [solververtailu](https://github.com/archeonis/unvibe-agent-kit/blob/a6da87f5a450afe6918e0d2ccd2b9fbfa3ad95ce/examples/solver-comparison.md), [mutaatiokoe](https://github.com/archeonis/unvibe-agent-kit/tree/a6da87f5a450afe6918e0d2ccd2b9fbfa3ad95ce/evals/mutation).

Avoimia toteutuspäätöksiä ovat Lean-pluginin prosessiraja ja oraakkelikyselyjen eräajo, Alloyn korvaamisjärjestys, valmis tai oma DES-moottori, tilastollisen evidenssin tarkka sopimus ja pilotin numeeriset tavoitteet. Kernelin riippumattomuus, yhteinen TypeScript-tietomalli ja .uv:ssa kuvatut ympäristötilakoneet sessiokytkentöineen ovat suunnitelman arkkitehtuurivaatimuksia. Priorisointi on ehdotus.

**Päätavoite:** verifioitu ja simuloitu ratkaisu ennen tuotantokoodia; toteutuksen tehtävänä on realisoida tämä ratkaisu ja tuottaa erillinen näyttö sen toimivuudesta.
