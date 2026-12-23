# Stdlibin automaattinen verifiointi ja testiajurien migraatio

Lähtökohta on commit `2f2f365`. Tilallinen refinement johtaa MBT:n ja kohdistetun PBT:n samasta `Step`-sopimuksesta ja concrete-manifestista. `Behavior.Project` tuottaa koneesta LTS:n, jonka ohjelmallinen `modelBased` osaa ajaa. `nativeNodeTests`, `cliObserver` ja `cliSession` ovat olemassa olevia toteutusankkureita.

Tavoitteena on, että linkitetty väite, muodostettu malli ja käytettävissä oleva havainto määräävät tarkistuksen ja sen näyttöluokan. `Behavior.ValidMachine` ja `Behavior.ValidLTS` kytketään suoraan refinementtiin. Node-testit hoidetaan esimerkkitestien ajurina ja CLI-ohjelmat sidotaan tavallisiksi SUT:eiksi TypeScript-rajapinnalla. `NodeTest`- ja `Cli`-moduulit sekä niitä varten tehdyt kaksi havaintopaketin reittiä poistuvat aktiivisesta jakelusta migraation yhteydessä. Pakettien julkaisu on erillinen vaihe.

## Verifiointipolkujen kattavuus

| Säilyvä stdlib | Automaattinen polku |
| --- | --- |
| `Collection`, `Strings` | Kanoninen evaluaattori tarkistaa arvoväitteen. Esimerkit tarkistavat uniikkiuden ja prefiksin. Toteutukseen sidottu pistekontrakti voi käyttää esimerkkejä tai PBT:tä. |
| `Relation`, `Graph`, `Refinement` | Semanttinen arviointi annetussa mallissa. Esimerkit tarkistavat relaation totaalisuuden, graafin syklittömyyden ja refinementin todistajapeiton. |
| `Operation` | Lähtöjoukko ja tulossuhde antavat hyväksytyt syötteet ja tulokset esimerkeille ja PBT:lle. Kattavuus edellyttää luotettavaa perustetta koko syöte- ja tulosjoukolle. |
| `Behavior` | `ValidMachine` tai `ValidLTS` antaa jäljet MBT:lle ja saavutettavat tila–komento-parit PBT:lle. Malliväitteet, kuten lukkiutumattomuus ja hiljainen divergenssi, arvioidaan annetusta mallista. |
| `Session`, `Role`, `Composition` | Semanttinen arviointi protokollan kelpoisuudelle, rooliprojektiolle tai simulaatiolle ja kokoonpanon yhteensopivuudelle. Toteutusvertailussa käytetään stdlibin `ToLTS`-deklaraatioita yhteisen käyttäytymisreitin kautta. |
| `Ast`, `Call`, `Dependency`, `Metrics`, `StaticRules` | TypeScriptin havainnot arvioidaan .uv-predikaatilla. Koetapaukset kattavat loogisen lauseen, kutsukiellon, riippuvuussuunnan, metriikkarajan ja täsmälliset löydökset. |
| `Judge` | Valtuutettu Pi-havainto arvioidaan .uv-predikaatilla. Koetapaukset kattavat kelvollisen viittauksen, rikkoutuneen kriteerin ja puuttuvan näytön. Raportin näyttöluokka on laadullinen. |

Kaikki 18 lähtötilan moduulia inventoidaan. Jokainen 16 säilyvän moduulin julkinen exportti saa luokituksen ja nimetyn hyväksymiskokeen. Aputyypit voidaan todentaa osana isompaa väitettä. Sama koe voi kattaa usean exportin roolin, kun yhteys näkyy testikartassa.

## DAG

~~~mermaid
flowchart TD
    T0["T0 Lähtötila ja testikartta"] --> T1["T1 Valinta ja näyttösopimus"]
    T0 --> T2["T2 Yhteinen käyttäytymismalli"]
    T1 --> T3["T3 Suora Machine- ja LTS-sidonta"]
    T2 --> T3
    T2 --> T4["T4 Malli- ja operaatioväitteet"]
    T1 --> T4
    T1 --> T5["T5 Havaintoväitteet"]
    T1 --> T6["T6 Node-esimerkkiajo"]
    T1 --> T7["T7 CLI tavallisena SUT:na"]
    T3 --> T8["T8 Stdlibin kattavuusportti"]
    T4 --> T8
    T5 --> T8
    T6 --> T9["T9 Vanhojen testiajorajapintojen poisto"]
    T7 --> T9
    T9 --> T8
    T8 --> T10["T10 Päästä päähän ja jakelu"]
~~~

## Tehtävät ja hyväksymiskriteerit

| Tehtävä | Toteutus ja todennettava hyväksymiskriteeri |
| --- | --- |
| **T0** | Poimi julkiset exportit linkitetystä stdlibistä. Merkitse jokaiselle mallin, väitteen tai aputyypin rooli, tarkistuspolku ja koetunniste. Inventaario vastaa koneellisesti 18 lähtömoduulin exportteja. Jokaisella poistuvalla pinnalla on nimetty migraatiokohde. Riippumaton arviointi varmistaa ennen toteutusta, että kokeet tarkistavat oikeaa SUT:ta, havaintorajaa ja väitettä. |
| **T1** | Tee yhteinen valintasopimus väitetyypille, muodostetulle mallille, havaintokyvylle ja vaaditulle näyttötasolle. Päätöstaulun testi kattaa semanttisen, esimerkki-, PBT-, MBT-, kattavan, staattisen, laadullisen ja avoimen valinnan perusteluineen. Käyttäjän tyyppialias ja alkuperäinen stdlib-tyyppi valitsevat saman polun. Samanniminen eri malli ja väärä havaintotyyppi saavat sidontadiagnostiikan tai avoimen tuloksen. Scope, havaintokyky ja valittu tarkistus näkyvät raportissa ja vaikuttavat näytön tuoreuteen. |
| **T2** | Yhdistä `Step` ja stdlibin `ValidLTS` yhteiseen ajomalliin. Käytä `Behavior.Project`ia `ValidMachine`-mallin normalisointiin. Kokeissa `Keep` säilyttää ja `Replace` vaihtaa tilan, molemmat alkutilat säilyvät, hiljainen askel ei päädy kutsuksi SUT:lle ja kelvollinen vaihtoehtoinen seuraaja jää mahdolliseksi. Jos sidonta ei kykene havainnoimaan tai alustamaan tarvittavaa käyttäytymistä, kyseinen velvoite jää avoimeksi. Pienennetyt jäljet pysyvät sallittuina ja tarjoutumaton komento jää lähettämättä. Nykyinen `Step`-laskurikoe läpäisee. |
| **T3** | Lisää refinementtiin suora viittaus käyttäytymismallia tuottavaan .uv-pisteeseen. Concrete-manifesti kytkee toteutuksen, suoritusrajan ja havainnot. Syötteet ja odotetut tulokset tulevat mallista. Yksi `CounterModel`-alias tyypille `Behavior.ValidMachine(...)` sekä yksi manifesti tuottavat molemmat ajot. Sama koe toimii myös `ValidLTS`-pisteestä. Oikea laskuri läpäisee otokset. Toisella `Add(1)`-kutsulla oikean arvon palauttava mutta tilan vääräksi jättävä mutantti refutoituu kummassakin tarkistuksessa. Seed/polku toistaa virheen, ja kummankin ajon näyttöluokka näkyy erikseen. |
| **T4** | Kytke puhtaat stdlib-väitteet kanoniseen evaluaattoriin ja `Operation`-sopimukset esimerkki-, PBT- ja kattavan tarkistuksen polkuihin. Käytä `Session.ToLTS`-, `Role.ToLTS`- ja `Composition.ToLTS`-pisteitä yhteisen käyttäytymisreitin kautta. Rikotut kokoelma-, graafi- ja vastaavuusehdot havaitaan. Sessio-, rooli- ja kokoonpanomallit tuottavat odotetun LTS-käyttäytymisen, ja kielletty viestijärjestys hylätään. Äärellinen carrier tai suuri otos ei yksin oikeuta kattavaan tulokseen. |
| **T5** | Kytke säilyvät TypeScript- ja Pi-havaintopolut valinta- ja näyttösopimukseen. Uusi TypeScript-sääntö lisätään muuttamalla vain .uv:ta. Koetyypit kattavat monirivisen loogisen lauseen, kielletyn kutsun ja riippuvuuden, metriikan sekä täsmälliset löydökset. Puuttuva lähde tai ratkaisematon vaadittu kohde jättää tuloksen avoimeksi. Pi-koe käyttää paikallista SDK-korviketta, hylkää keksityn sitaatin, säilyttää laadullisen näyttöluokan ja jättää tarkistuksen avoimeksi ilman lupaa tai vaadittua aineistoa. |
| **T6** | Siirrä Node-testien suoritus esimerkkiverifierin ajuriksi ja käytä nykyistä `nativeNodeTests`- ja `node:test`-integraatiota. Sama .uv-esimerkki antaa saman arvion tavallisella esimerkkiajolla ja Node-ajurilla. Vain valittu testi ajetaan täsmälleen kerran. Odotusvirhe refutoi, puuttuva tai ohitettu testi jää avoimeksi ja kaatuminen raportoi ajovirheen. Nimetty käsin kirjoitettu testi tuottaa empiiristä näyttöä, jonka suhde .uv-väitteeseen ilmoitetaan. Pelkkä listaus ei käynnistä testejä. |
| **T7** | Siirrä CLI-skenaariot tavalliseen TypeScript-SUT-sidontaan. Käytä nykyisiä prosessi- ja istuntoprimitiivejä, kun väite riippuu oikean prosessin havainnoista. Speksissä kuvataan sovelluksen omat pyynnöt ja tulokset. Samasta ohjelmasta tarkistetaan oikea prosessiajo ja kahden komennon istunto. Ensimmäisen komennon tallentama tila näkyy toiselle. Väärä tuloste, paluukoodi tai tilamuutos refutoi, ja aikakatkaisu tai käynnistysvirhe raportoi ajovirheen. |
| **T8** | Kytke inventaario CI:hin muodostusauditin rinnalle. Portti kattaa kaikki 16 säilyvän moduulin julkiset exportit myös käyttäjäkirjaston alias-kontrollilla. Jokainen rivi linkittyy ajettavaan tapaukseen ja näyttöluokkaan. Kunkin verifiointipolun testeissä on soveltuva läpäisevä, refutoiva ja avoimeksi jäävä kontrolli. Väliaikainen luokittelematon exportti, puuttuva testitunniste ja väärä näyttöluokka kaatavat portin. |
| **T9** | Poista `NodeTest` ja `Cli` stdlibistä sekä `node.tests`- ja `cli.steps`-reitit ja niiden plugin-workspacet aktiivisesta jakelusta. Päivitä paketointi, julkaisuvalinnat, lockfile ja migraatio-ohjeet. Kaikilla T0:ssa säilytettäviksi merkityillä käyttötapauksilla on läpäisevä korvaava koe. Puhtaan tarball-asennuksen paketti- ja exporttilista vahvistaa poistot. Vanha mallituonti tai plugin-viittaus saa selkeän diagnostiikan, ja migraatio-ohjeen korvaava sidonta toimii. |
| **T10** | Aja muodostusauditointi, verifiointikattavuusportti, regressiot ja puhdas tarball-asennus. Puhdas kuluttaja ajaa `ValidMachine`-laskurin molemmat toistot, .uv:sta johdetun Node-esimerkin, oikean CLI-istunnon sekä TypeScript- ja Pi-kontrollit. Otoksia ei kirjata kattavaksi näytöksi. Rikotut toteutukset hylätään väitteen vastaisen havainnon perusteella. Työtilan regressiot läpäisevät ilman ohituksia. |

## Näytön tulkinta

Malliväite arvioidaan annetussa mallissa ja scopessa. Seurattujen havaintojen onnistunut otanta jää empiiriseksi. Kattava toteutusväite edellyttää riippumatonta perustetta koko vaaditulle syöte- ja tulosjoukolle. Osittainen sidonta voi arvioida havaittavan väitteen, ja havaintoa vailla olevat velvoitteet jäävät avoimiksi.

## Lähtötilan migraatiokartta

- NodeTest.Selection, NodeTest.Result ja node.tests siirtyvät Verificationin esimerkkiverifieriin. Nimettyjen testien valinta, poisjäänti, toistuva nimi, assertion-virhe ja ajovirhe säilyvät erillisinä kontrollitapauksina.
- Cli.Invocation, Cli.Step ja cli.steps siirtyvät tavalliseen lähdekohteen TypeScript-sidontaan. Todellinen prosessi ja peräkkäisten komentojen jaettu istunto säilyvät kontrollitapauksina.
- Kummankin pluginin paketti-, lockfile-, julkaisuvalinta- ja tarball-pinnat poistetaan vasta korvaavan kokeen kautta.
- Riippumattoman arvioinnin erottelukokeet ovat toinen Add palauttaen arvon 2 muuttamatta tilaa, aidosti erilliset alkutilat, Keep ja Replace eri tiloilla, hiljaiseen tapahtumaan kohdistamattomat kutsut sekä samanniminen väärä tyyppialias. Node-ajossa erotetaan assertion, puuttuva tai ohitettu tapaus ja kaatuminen. CLI-ajossa havainnoidaan oikeaa tulostetta, paluukoodia ja tilaa. Inventaarioportin mutaatiot kohdistuvat exporttiin, testitunnisteeseen ja näyttöluokkaan erikseen.
