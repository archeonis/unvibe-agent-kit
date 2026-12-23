# Unviben refinement-julistus, concrete-manifesti ja verifierin valinta

Lähtökohta on cc01804. Nykyinen createUnvibe, kiinnitetyn artefaktin hankinta ja kuitit muodostavat yhteisen toteutuspolun. TypeScript-, CLI-, Node- ja Pi-pluginit sekä PBT- ja MBT-moottorit siirretään käyttämään sitä.

## Tavoitesopimus

Ehdotettu syntaksi. Abstraktin mallin alkutila ja askelfunktio ovat tavallisia, nimettyjä .uv-deklaraatioita.

~~~uv
refinement ImplementationRefines
  abstract
    initial Counter.Initial
    step Counter.Step
  end abstract
  concrete "./counter.concrete.json"
  gluing Counter.Gluing
end refinement
~~~

Concrete-polku ratkaistaan suhteessa julistuksen .uv-tiedostoon. JSONissa on vain sut, carrier ja scope. SUT sisältää kohdelajin ja tarvittavat tekniset sidonnat, kuten artefaktin, vientisymbolin, tilan lukutavan ja komentojen parametrimäppäyksen. SUT:n suhteelliset polut ratkaistaan suhteessa JSONiin. Carrier ja scope voivat sisältää arvot tai viitata .uv-arvoihin julistuksen mallin ja näkyvyyssääntöjen kautta.

Artefaktin käyttäytyminen toimii refinementin konkreettisena osapuolena. Konkreettisen tilan tyyppi tulee liimainvariantin parametrista. Koodiin sidottu julistus ei edellytä lisäksi kirjoitettua konkreettista siirtymämallia. Puhtaasti mallienväliset refinementit säilyvät.

Concrete-manifestin rakenne määritellään omassa versionoidussa JSON Schema -tiedostossa (Draft 2020-12). Sama toimitettava schema toimii dokumentaation, editorituen ja kernelin validoinnin lähteenä. Kernel käyttää mukana toimitettua schemaa paikallisesti. Manifesti ei valitse ajossa verkosta ladattavaa schemaa. Rakenteen validointi tehdään heti JSON-jäsennyksen jälkeen, ennen SUT-polun, symbolin, komentojen tai carrier- ja scope-viittausten käyttöä. Sen jälkeen tarkistetaan polkujen sallittavuus, symbolin olemassaolo ja yhteensopivuus .uv-tyyppien kanssa.

Kielen mukana toimitetut tiedostopuu-, lähdekoodi- ja muut käsitemallit ovat tavallisia .uv-tyyppejä ja predikaatteja. Konkreettisen sidonnan paketti tuottaa niihin kuuluvia havaintoja. Kernel arvioi väitteen ja näytön vahvuuden.

## DAG

~~~mermaid
flowchart TD
    T0["T0 Sopimus ja testikartta"] --> T1["T1 .uv-syntaksi ja muodostus"]
    T0 --> T2["T2 Concrete-manifestin lukija"]
    T1 --> T3["T3 Yhteinen refinement-polku"]
    T2 --> T3
    T3 --> T4["T4 Automaattinen verifierin valinta"]
    T3 --> T5["T5 TypeScript"]
    T3 --> T6["T6 CLI ja Node"]
    T3 --> T7["T7 Pi"]
    T4 --> T8["T8 PBT ja MBT"]
    T5 --> T9["T9 Migraatioportti ja vanhan polun poisto"]
    T6 --> T9
    T7 --> T9
    T8 --> T9
    T9 --> T10["T10 Laskurin päästä päähän -koe"]
    T10 --> T11["T11 Puhdas asennus ja regressioportti"]
~~~

## Tehtävät ja hyväksymiskriteerit

| Tehtävä | Toteutus | Todennettava hyväksymiskriteeri |
| --- | --- | --- |
| **T0** | Kiinnitä julistuksen merkitys, manifestin v1-muoto ja tulosluokat. Tee kartta nykyisistä julkisista poluista sekä positiivisista, negatiivisista ja puuttuvan näytön kontrolleista. | Kartassa ovat kiinnitetyn Node-artefaktin hankinta, TypeScript, CLI, Node-testit, Pi, PBT ja MBT sekä olemassa olevien mallienvälisten refinementien polku. Jokaisella säilytettävällä käyttäytymisellä on nimetty testi ja odotettu näyttöluokka. Riippumaton arvioija tarkistaa kartan ja laskurikokeen ennen tuotantototeutusta. |
| **T1** | Lisää refinement-julistus kielioppiin, AST:hen, linkitykseen ja muodostukseen. Säilytä concrete-viittauksen lähdesijainti. | Parseri hyväksyy esimerkin ja raportoi tuplatun tai puuttuvan kohdan sijainnin. Linkitys hylkää tuntemattomat mallin ja invariantin. Muodostus hylkää väärän ariteetin, yhteensopimattoman tilatyypin ja tuloksen, joka ei ole predikaatti. Vanhat .uv-ohjelmat ja muodostusinventaario läpäisevät. Pelkkä jäsennys tai muodostus ei lataa SUT-moduulia. |
| **T2** | Määrittele ja toimita concrete-manifestille versionoitu JSON Schema (Draft 2020-12). Validoi koko manifesti paikallisesti heti jäsennyksen jälkeen. Ratkaise polut, vientisymbolit, luotetut pakettiviittaukset ja .uv-arvot, kun rakenne on hyväksytty. | Hyväksytty laskurimanifesti toimii. Pakollisen kentän puuttuminen, tuntematon kenttä ja väärä arvo- tai kohdelaji hylätään JSON-polun osoittavalla virheellä. Sivuvaikutuksia mittaava koe vahvistaa, että hylätyn manifestin SUT-polkuja tai .uv-arvoviittauksia ei ratkaista, moduulia ei tuoda eikä SUT:ta käynnistetä. Skeeman läpäissyt karkaava polku, tuntematon symboli tai .uv-tyyppivirhe hylätään erillisessä sidontavaiheessa. Kokonaisluvut eivät menetä tarkkuutta. |
| **T3** | Yhdistä julistus nykyiseen refinement-kerneliin. Yhtenäistä havainnon hankinta, tilojen ja tulosten tyyppitarkistus, kuitit, ajon identiteetti ja tuloksen tallennus. | Kernel tarkistaa alkutilan, abstraktin operaation sallitun tuloksen sekä seuraavan tilan invariantin. Oikea paluuarvo ja väärä seuraava tila tuottavat refutaation. Virheellinen havainto, puuttuva näyttö ja ajovirhe säilyvät erillisinä. Listaus ei käynnistä SUT:ta tai pluginia. Muutettu manifesti, artefakti, malliriippuvuus, carrier tai scope vanhentaa näytön. Hankinnassa havaittu syötemuutos estää uuden hyväksyvän merkinnän. Kiinnitetyt artefaktikuitti- ja drift-testit säilyvät. |
| **T4** | Valitse verifier deterministisesti väitetyypin, rajauksen ja sallittujen näyttölähteiden perusteella. Raportoi valinta ja sen peruste. | Päätöstaulun testit osoittavat staattisen tarkistuksen, PBT:n, MBT:n, rajatun kattavan tarkistuksen, laadullisen arvioinnin ja avoimen tuloksen valinnan. Äärellinen carrier tai suuri ajomäärä ei yksin tuota kattavaa näyttöä. Yhteensopimattoman tai epäselvän kyvykkyyden tapauksessa tarkistus jää avoimeksi. Samat valmistellut syötteet tuottavat saman valinnan. |
| **T5** | Siirrä opt-in TypeScript-havainnot tavallisiin lähdekoodimalleihin ja refinement-sidontaan. | Nykyiset typescript-policy-scenario-kontrollit ajetaan uuden sidonnan kautta. Uusi koodisääntö ja sen hyväksymisehto lisätään muuttamalla vain .uv:ta. Tarkat sijainnit ja osumien lukumäärä säilyvät. Kielletty riippuvuus hylätään. Ratkaisematon tai rajauksen ulkopuolinen vaadittu kohde jättää tuloksen avoimeksi. |
| **T6** | Siirrä CLI:n yhden ajon ja istunnon sekä Node-testien sidonnat yhteiseen hankintaan. | Ensimmäisen CLI-komennon kirjoittama tila näkyy toiselle samassa istunnossa. Väärä tuloste hylätään. Valittu Node-testi ajetaan täsmälleen kerran, oikea assertion-hylkäys erotetaan puuttuvasta, ohitetusta ja kaatuneesta testistä. Pelkkä listaus ei aja komentoja eikä testejä. |
| **T7** | Liitä Pi tavalliseen dokumentti- tai rubric-malliin laadullisen näytön lähteeksi. Pidä lupa ja rajattu aineistonvalinta hankinnassa. | Käytä paikallista SDK-korviketta. Sama validoitu kriteerikohtainen havainto antaa eri tuloksen pelkällä predikaattimuutoksella. Keksittyä sitaattia ei hyväksytä, riittämätön näyttö jättää tarkistuksen avoimeksi ja luvan puuttuessa SDK:ta ei käynnistetä. Laadullinen näyttö ei täytä loogisen tai kattavan näytön vaatimusta. |
| **T8** | Kytke nykyiset esimerkki-, PBT- ja MBT-moottorit samoihin sidontoihin. Säilytä generointi, replay, pienennys ja kattavuus. | Nykyiset otantaskenaariot toistavat vastaesimerkin seedillä ja polulla. .uv-mallin kieltämä syöte ei päädy SUT:lle. Jokainen MBT-jälki alkaa uudesta instanssista. Julistuksen hyväksymisehdon muutos näkyy ilman verifiointikoodin muutosta. Läpäissyt otos jää otokseksi. |
| **T9** | Osoita migraatiokartan kattavuus, vaihda CLI yhtenäiseen suunnitelmaan ja poista erillinen StaticChecks.rules- ja havaintotunnistepolku, kun kaikki korvaavat testit läpäisevät. Päivitä pakettiviennit ja dokumentaatio. | Jokaisella T0:ssa säilytettäväksi merkityllä käyttäytymisellä on vihreä korvaava testi. Puhdas projekti löytää .uv-refinementit ilman unvibe.plugins.json- tai refines.json-tiedostoa. Staattiset ja ajonaikaiset tarkistukset käyttävät samaa suunnitelmaa, näyttöluokkia ja tallennusta. Pakettien neutraali ydin säilyy opt-in-toimittajista riippumattomana. Mahdollinen vanhan julkisen API:n siirtymäsovitin käyttää samaa kerneliä. |
| **T10** | Aja alla kuvattu laskurikoe normaalista CLI-komennosta oikeaa Node-artefaktia vasten. | Positiiviset, negatiiviset, puuttuvan näytön ja vanhenemisen kontrollit läpäisevät. Koe vahvistaa valinnan MBT:n ja kattavan tarkistuksen välillä sekä todentaa riippumattomasti yhden komennon invarianttivirheen. |
| **T11** | Aja muodostusauditointi, työtilan regressiot, paketointitarkastus ja puhdas tarball-asennus. | Ei epäonnistumisia tai ohituksia. Puhdas asennus ajaa laskurin, TypeScript-, CLI-, Node- ja Pi-skenaariot sekä PBT/MBT-replayn ilman viittauksia työtilaan. Pakkaus ja asennus käyttävät paikallisia tarballeja. Tarballista löytyvä schema hyväksyy laskurimanifestin ja hylkää rikotun manifestin ilman verkkoa tai SUT:n käynnistymistä. Julkaisu on erillinen vaihe. |

## Verifierin automaattisen valinnan taulu

Valinta tehdään ennen SUT:n suoritusta. Verifierin identiteetti, valintaperuste, rajaus ja toteutuneet ajoasetukset tallennetaan raporttiin.

| Valinta | Edellytys | Hyväksytyn ajon näyttö |
| --- | --- | --- |
| Staattinen | Väite koskee lähdekoodi- tai tiedostomallia ja valittu projektio voi toimittaa vaaditut havainnot. | Staattinen näyttö vain katetulle kohteelle. |
| Kattava rajattu tarkistus | Kernel voi luetella vaaditun rajatun joukon ja varmistaa luotettavasta perusteesta, että kaikki vaaditut tulokset katetaan. | Rajattu varmennus valitussa scopessa. |
| PBT | Väite koskee yksittäisen syötteen ja tuloksen välistä sopimusta, ja saatavilla on ajettava kutsu ja hyväksyttävien syötteiden lähde. | Otos tai toistettava vastaesimerkki. |
| MBT | Väite koskee tiloja tai jälkiä, ja SUT voidaan alustaa sekä askeltaa. Täydellinen tuloskattavuus puuttuu. | Otos tai toistettava vastaesimerkki. |
| Laadullinen | Väite pyytää laadullista arviointia ja valtuutettu toimittaja on käytettävissä. | Laadullinen näyttö. |
| Avoin | Yhteensopivaa, valtuutettua menetelmää tai vaadittua näyttöä ei ole. | Syy avoimeen tulokseen. |

Kattavuusperuste tulee rajatusta mallista ja luotettavasta hankintaperusteesta. SUT:n oma väite determinismista tai testien lukumäärä ei riitä. Ei-determinististä abstraktia mallia arvioitaessa mahdollinen yhteensopiva seuraaja ei saa kadota testityökalun mielivaltaisen valinnan vuoksi.

## Laskurin päästä päähän -koe

Syötteet ovat spec/counter.uv, siihen linkitetty spec/counter.concrete.json ja todellinen src/counter.mjs, jonka vientisymboli on createCounter. Abstrakti alkutila on value = 0, konkreettinen alkutila on base = 10, delta = -10 ja invariantti on value = base + delta. Carrierissa ovat abstraktit arvot 0–3, niitä vastaavat konkreettiset tilat ja komennot Add(1) sekä Read. Scope alkaa alkutilasta ja sisältää enintään kolme askelta. Koe käyttää normaalin CLI:n verify --json -polkua ja ajaa positiivisen sekä negatiiviset kontrollit erillisissä tilapäisissä kuluttajaprojekteissa.

1. Listaa refinement. Se löytyy .uv-julistuksesta ja osoittaa oikeaan JSONiin ja vientisymboliin. Toteutuksen käynnistysmerkintää tai uutta näyttöä ei synny.
2. Aja oikea toteutus ilman kattavuusperustetta. Raportti valitsee MBT:n, näyttää ajossa käytetyn scopen ja ilmoittaa tuloksen otoksena. Ajo kattaa vähintään tunnetun jäljen Add(1), Read.
3. Vaihda toteutukseen, jossa Add(1) palauttaa oikean arvon 1 mutta jättää delta-arvon arvoon -10. Raportti refutoi invariantin ensimmäisellä askeleella. Pienennetty jälki on Add(1). Toisto raportin seedillä ja polulla refutoi saman invariantin samalla tilaparilla. Koe todentaa erikseen oikean paluuarvon sekä väärän konkreettisen jälkitilan.
4. Aja oikea toteutus riippumattomasti hyväksytyllä kattavuusperusteella. Kernel valitsee kattavan rajatun tarkistuksen ja raportoi kahdeksan kolmen askeleen jonoa sekä niiden alkutilan ja prefiksit peittävän näytön. Yksi puuttuva vaadittu tulos estää kattavan varmennuksen.
5. Vaihda vientisymboli tuntemattomaksi sekä tee kukin muutos erikseen alkuperäiseen manifestiin, artefaktiin, carrieriin ja scopeen. Virheellinen symboli estää ajon. Jokainen kelvollinen muutos vanhentaa aiemman näytön. Pelkkä listaus säilyttää näyttötiedoston ennallaan.
6. Toista asennetulla CLI:llä puhtaassa kuluttajassa. Koe käyttää pakattuja kirjastoja ja konkreettista laskuria. Kuluttaja ei tarvitse erillistä plugin-rekisteriä eikä työtilan sisäisiä pakettipolkuja.

## Toteutusankkurit

- Nykyinen refinement-kernel ja hankintakuittien tarkistus ovat tiedostoissa packages/verification/src/refinement/verification.ts ja node-acquisition.ts.
- Havaintojen yhteinen polku on packages/verification/src/refinement/concrete-observation.ts. Asennettujen havaintopakettien dynaaminen lataus on tiedostossa plugin-registry.ts.
- Migraation lähtötestit ovat scripts/typescript-policy-scenario.mjs, scripts/runtime-plugin-scenarios.mjs, scripts/sampling-scenario.mjs ja scripts/library-pack.test.mjs.
- Laskurin koe on tiedostossa scripts/concrete-counter-scenario.mjs. CLI-testi käyttää myös erikseen valtuutettua hostia, joka kiinnittää laskuriartefaktin sisällön ennen kattavuusperusteen myöntämistä.

### Lähtötilan regressiokartta

| Käytössä oleva pinta | Nykyinen verrokkitesti | Säilytettävä erottelu |
| --- | --- | --- |
| Mallienvälinen ja kiinnitetyn artefaktin refinement | verification/tests/check/refinement-verification.test.ts ja node-acquisition.test.ts | Tyypitetty havainto, kuitti, hyväksytty rajaus, jäljen refutaatio ja syötemuutoksen esto |
| TypeScript | scripts/typescript-policy-scenario.mjs ja verification/tests/check/typescript-policy.test.ts | Löydöksen sijainti, lähdejoukon kattavuus, ratkaisematon riippuvuus ja käytettyjen tavujen drift |
| CLI ja Node | scripts/runtime-plugin-scenarios.mjs ja verification/tests/check/native-bindings.test.ts | Täsmällinen valinta, puuttuva tai ohitettu tapaus, istunnon tila ja oikea assertion-hylkäys |
| Pi | scripts/runtime-plugin-scenarios.mjs ja plugin-pi-judge/tests/transport.test.ts | Todellinen sitaatti, puuttuva lupa, riittämätön ja virheellinen näyttö, laadullinen tulos |
| Esimerkit, PBT ja MBT | scripts/sampling-scenario.mjs ja verification/tests/check/spec-driven-sampling.test.ts | Syötteen admissio, tapausraja, pienennys, toisto ja erillinen otosnäytön vahvuus |
| Julkisen paketin ja CLI:n polku | scripts/library-pack.test.mjs ja cli/tests/verify.test.ts | Puhdas asennus, sivuvaikutukseton listaus, oikea tarkistusvalinta ja stale-tila |

Laskurin riippumaton negatiivinen oraakkeli on yksi askel. Alkutilassa konkreettinen summa on 0, ja Add(1):n jälkeen abstrakti odotus on 1. Mutantti palauttaa 1 mutta säilyttää konkreettisen summan nollana. Oikea refutaatio edellyttää näiden arvojen havainnointia samalta ajolta. Manifestin negatiivinen kontrolli käyttää vääräntyyppistä symbolia ja moduulin yläosan käynnistysmerkintää, jota ei saa syntyä.
