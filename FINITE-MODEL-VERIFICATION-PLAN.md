# Äärellisten mallien todistajat ja tilaläpikäynti

## Tavoite

Unvibe tarkistaa `.uv`-mallista valitun turvallisuusväitteen äärellisellä tilajoukolla tai enintään n siirtymän jäljillä. Käyttäjä voi antaa todistajan `.uv`-pisteenä tai pyytää työkalua muodostamaan sen. Sama tarkistin hyväksyy kummankin. Rikkoutuneesta väitteestä saadaan tarkistettava ja toistettava polku alkutilasta rikkomukseen. Toisessa vaiheessa sama näyttöketju kattaa kahden äärellisen mallin simulaatiotodistajan.

Lähtökohtana ovat `abstract truth`, ohjelmallisen evaluaattorin `EvaluationScope`, stdlibin `Behavior.ValidLTS`, `Behavior.Project` ja `Behavior.ReachableStates` sekä Verificationin olemassa oleva käyttäytymisgraafin käsittely. Toteutus hyödyntää kanonista evaluaattoria mallin, invariantin ja todistajapisteen muodostamiseen. Läpikäynti ja todistajan tarkistus käyttävät samoja kanonisia tila- ja siirtymäidentiteettejä. [Kielen arviointirajapinta](packages/language/src/runtime/verify.ts) · [Behavior-stdlib](packages/language/stdlib/behavior.uv) · [Verificationin LTS-graafi](packages/verification/src/model/lts.ts)

## Scopen ja näytön sopimus

| Käsite | Merkitys |
| --- | --- |
| Äärellinen tilamalli | Tarkistus kattaa annetun LTS:n kaikki saavutettavat tilat, kun läpikäynti saavuttaa kiintopisteen tai todistaja osoittaa invariantin säilyvän mallin siirtymissä. |
| Syvyysraja `n` | Väite koskee kaikkia mallin alkutiloja ja kaikkia niistä alkavia, enintään `n` siirtymän jälkiä. Alkutila on syvyydellä 0, ja ensimmäisessä versiossa myös hiljainen siirtymä kuluttaa yhden askeleen. |
| Evaluaattorin carrier | Rajaa esimerkiksi `Members`-lausekkeen luetteloinnin mallia muodostettaessa. Kohdassa T0 vahvistetaan, millä perusteella sen täydellisyys voidaan hyväksyä. |
| Suorituksen työraja | Kesken jäävä tarkistus antaa avoimen tuloksen ja diagnostiikan. Valmis syvyysrajattu tarkistus ilmoittaa täsmällisen rajan. |

Malliväitteen näyttö koskee linkitettyä mallia ja valittua scopea. Jos mallissa on siirtymä scopen ulkopuolelle, sen käsittely seuraa valitun scopen ehtoa. Täyden mallin sulkeumatarkistus hylkää siirtymän, jonka kohde puuttuu todistajasta. Syvyysrajan kohdalla seuraava siirtymä kuuluu vasta seuraavaan kerrokseen. PBT ja MBT tuottavat empiiristä näyttöä ajettavasta toteutuksesta. Toteutuksen käyttäytymisen formaali kattavuus edellyttää erikseen tarkistettavaa yhteyttä toteutuksen ja mallin välillä.

## DAG

~~~mermaid
flowchart TD
    T0["T0 Semantiikka ja hyväksymisfixture"] --> T1["T1 Malliväitteen sidonta ja scope"]
    T0 --> T2["T2 Kanoninen graafi ja läpikäynti"]
    T0 --> T3["T3 Todistajan ja vastaesimerkin tarkistin"]
    T2 --> T4["T4 Automaattinen todistaja ja polku"]
    T3 --> T4
    T1 --> T5["T5 CLI, raportti ja tuoreus"]
    T4 --> T5
    T5 --> T6["T6 Kone- ja handshake-kokeet"]
    T2 --> T7["T7 Simulaatiotodistaja kahdelle mallille"]
    T3 --> T7
    T6 --> T8["T8 Simulaation käyttöönotto"]
    T7 --> T8
~~~

T6 päättää turvallisuustarkistuksen ensimmäisen julkaisukelpoisen vaiheen. T7–T8 lisäävät mallien välisen simulaation.

## Tehtävät ja hyväksymiskriteerit

| Tehtävä | Toteutus ja todennettava hyväksymiskriteeri |
| --- | --- |
| **T0 – Semantiikka ja hyväksymisfixture** | Määrittele mallissa tarkistettava invariantti, täsmällinen saavutettavuusjoukko ja vastaesimerkin oikeellisuus erillisinä väitteinä. Kirjaa mahdolliset terminaalitilojen lähtevät siirtymät; ensimmäisessä turvallisuustarkistuksessa myös ne kuuluvat mallin siirtymiin. Kiinnitä käsin ratkaistu laskurifixture, jossa on useita alkutiloja, epädeterministisiä ja hiljaisia siirtymiä sekä saavuttamaton solmu. Taulukoi odotetut tilat, sallittu virhepolku ja tulokset rajoilla 0, `n` ja `n+1`. Riippumaton arviointi varmistaa, että fixture paljastaa yhden alkutilan tai seuraajan pudottamisen. |
| **T1 – Malliväitteen sidonta ja scope** | Määrittele yksi linkitetty sidonta, joka nimeää mallipisteen, yksipaikkaisen invariantin, scopen ja valinnaisen todistajapisteen. Toteuta muodostus ja koneluettava validointi valittuun sidontamuotoon. Jos käytetään manifestia, validoi se omalla JSON Schemalla ennen kenttien käyttöä. Hyväksy linkitetty `Behavior.ValidLTS` ja `Behavior.ValidMachine` alias mukaan lukien. Tuntematon viite, väärä invariantin argumentti, virheellinen raja ja scopen ristiriitaiset kentät saavat sijainnillisen diagnostiikan. Nykyinen `abstract truth` säilyttää toimintansa. |
| **T2 – Kanoninen graafi ja läpikäynti** | Käytä olemassa olevaa LTS-graafia ja normalisoi kone `Behavior.Project`illa. Käy läpi kaikki alkutilat ja kaikki sallitut seuraajat. Säilytä syvyysrajatussa ajossa tarvittava tieto tilasta ja syvyydestä. T0:n käsin laskettu tilajoukko täsmää. Syklinen malli päättyy kiintopisteeseen. Solmulle, jolla on useita eri edeltäjiä, saadaan kelvollinen polku. Rajan 0 koe tarkistaa alkutilat, ja työbudjetin katkaisukoe jää avoimeksi. |
| **T3 – Riippumaton tarkistin** | Tarkista `.uv`-pisteenä annettu invarianttitodistaja suoraan kanonisesta mallista. Täyden mallin joukon pitää sisältää kaikki alkutilat, sisältää vain mallin turvallisia tiloja ja olla suljettu siirtymien suhteen. Syvyysrajatussa todistajassa tarkista vastaavat alustus- ja sulkeumaehdot kerroksittain rajaan asti. Jos todistaja väittää joukon olevan täsmälleen saavutettava, varmista lisäksi jokaiselle luetellulle tilalle alkutilaan juurtuva edeltäjäketju. Tarkista myös vastaesimerkkipolun alkutila, jokainen siirtymä, raja ja viimeisen tilan rikkomus. Kontrollit hylkäävät puuttuvan alkutilan, unohtuneen seuraajan, juurettoman edeltäjäsyklin ja väärennetyn rikkomustilan. Hylätty todistaja ei itsessään refutoi malliväitettä. |
| **T4 – Automaattinen todistaja ja vastaesimerkki** | Tuota läpikäynnistä tarkistettava todistaja tai rikkomuspolku. Käytä T3:n tarkistinta ennen näyttöä. T0:n oikea malli läpäisee sekä käsin kirjoitetulla että tuotetulla todistajalla. Mutantti löytyy, kun raja kattaa rikkomuksen ensimmäisen mahdollisen syvyyden. Syvyyttä yhtä pienemmällä rajalla tarkistus voi onnistua vain kyseisessä rajassa. Jos läpikäynti keskeytetään ennen kattavuutta, näyttö jää avoimeksi; jo löydetty, T3:ssa hyväksytty vastaesimerkki voi silti refutoida väitteen. |
| **T5 – CLI, raportti ja tuoreus** | Tee malliväite näkyväksi `unvibe verify --list --json` -listauksessa ja ajettavaksi tavallisella `--obligation`-valinnalla. Raportoi väite, mallin identiteetti, tulos, valmis scope tai keskeytyksen syy ja tarkistettava näyttö. Todista kokeella, että tallennettua todistajaa ja polkua voi tarkistaa uudestaan ilman uutta hakua. Mallin, invariantin, scopen, todistajan tai tarkistimen identiteetin muutos merkitsee aiemman näytön vanhentuneeksi. MBT/PBT-otanta säilyttää empiirisen näyttöluokan. |
| **T6 – Päästä päähän -kokeet ja ohjeet** | Aja T0:n laskuri julkisen CLI:n kautta puhtaasta tarball-asennuksesta. Oikea LTS ja vastaava `ValidMachine` läpäisevät. Vain yhdessä epädeterministisessä haarassa oleva virhe refutoituu ja polku voidaan tarkistaa uudestaan. Käytä lisäksi paketoitua `HandshakeExample.Graph`-mallia. Tarkista invariantti, että hyväksytyn `Transfer`-tapahtuman jälkeen molemmat osallistujat ovat siirtyneet eteenpäin, ja refutoi rakenteellisesti kelvollinen LTS-mutantti, jonka `Transfer`-reuna vie tilaan, jossa palvelu on edelleen lähtötilassaan. Aja nykyiset handshake-, PBT- ja MBT-regressiot. Lisää skill-ohjeisiin täysin ajettava esimerkki kirjoitetusta ja generoidusta todistajasta. |
| **T7 – Kahden mallin simulaatiotodistaja** | Rajaa ensimmäinen versio äärellisiin `Behavior`-malleihin ja stdlibin nykyiseen heikon simulaation tulkintaan. Tarkista annetun relaation tilaparit, vaadittu alkutilojen peitto, jokaisen soveltuvan konkreettisen siirtymän sallittu abstrakti vastine, syötteiden säilyminen ja terminaalisuhde valitun refinement-väitteen mukaisesti. Hyödynnä `Behavior.GreatestSimulation`ia ehdokkaan muodostamiseen. Hyväksy käsin tarkistettu oikea relaatio ja hylkää kontrollit, joista puuttuu alkupari tai yksi epädeterministinen tai hiljainen vastine. Raportoi hylätyn relaation rikottu ehto erikseen väitteen refutaatiosta. |
| **T8 – Simulaation CLI ja pääteportti** | Kytke simulaatio malliväitteen sidontaan, raporttiin ja tuoreusseurantaan. Puhdas tarball-asennus tarkistaa kahden pienen mallin käsin kirjoitetun ja generoidun todistajan. Rikkoutunut relaatio saa täsmällisen löydöksen. Dokumentoi hyväksytyn simulaation scope ja mitä ehtoja se kattaa. Aja muodostusauditointi, verifioinnin kattavuusportti, regressiot ja puhdas pakettikoe. |

Ennen T1:n toteutusta valitaan speksitason sidonnan pintamuoto ja kuvataan scopen täydellisyys osana T0:n sopimusta. Malliin jäävät aina kanoninen väite, invariantti ja mahdollinen kirjoitettu todistaja. Toteutusartefaktin kytkentä käyttää nykyistä concrete-manifestia.

## Toteutuksessa valittu sidonta ja hyväksymisfixture

Käytä `abstract safety Module.Model end abstract`- tai `abstract simulation Module.Mapping end abstract` -julistusta ja `scope "./name.model.json"` -kytkentää. Mallimanifesti validoidaan erillisellä JSON Schemalla. Mahdollinen evaluaattorin carrier nimetään äärellisenä `.uv`-joukkona. Sen täydellisyys on käyttäjän ilmoittama scopen oletus, jonka alkuperä kirjataan. Tarkistus koskee tämän oletuksen alla muodostuvaa mallia.

Laskurin alkutilat ovat 0 ja 10. Molemmista on hiljainen askel tilaan 1. Kaksi saman komennon vaihtoehtoa vievät tiloihin 2 ja 3. Tilasta 2 on paluureuna tilaan 1. Tila 9 on saavuttamaton. Tila 1 on merkitty terminaaliksi, ja sen lähtevät reunat on silti tarkistettava. Rajalla 0 saavutettavat tilat ovat {0, 10}, rajalla 1 {0, 1, 10} ja rajalla 2 {0, 1, 2, 3, 10}. Jos pelkkä tila 3 rikkoo invarianttia, lyhin rikkomuspolku kulkee jommastakummasta alkutilasta tilan 1 kautta tilaan 3. Toinen mutantti rikkoo invariantin vain alkutilassa 10.

Täsmällinen todistaja merkitsee kuhunkin tilaan sen lyhimmän etäisyyden. Jokainen edeltäjä lyhentää etäisyyttä yhdellä, ja jokaisen scopen sisäisen siirtymän kohteen ilmoitettu etäisyys on enintään lähtötilan etäisyys plus yksi. Näin syklinen malligraafi ei voi tuottaa juuretonta todistajaa. T0:n riippumaton arviointi nosti esiin erillisen alkutilamutantin, aidon edeltäjäsyklin ja handshaken havainnon säilyttämisen. Simulaatiossa arviointi lisäsi kontrollit abstraktin hiljaisille askelille molemmin puolin näkyvää askelta, erikseen vaaditulle abstraktille alkutilalle, abstraktille syötteelle ja terminaalivastineelle.
