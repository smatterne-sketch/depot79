// Genereert seed/*.json: de startinhoud van Depot 79 (stand 23 december 2026).
// Bron: vault Kennis/Sven - context voor AI-agents.md, Projects/Depot 79/*.md, OBD-sm-geheugen.
// Geen VIN, kenteken of factuurgegevens: die voert Sven zelf in (prive-opslag).
import { writeFileSync, mkdirSync } from "node:fs";
const TB = "Gangbare waarde, nog te bevestigen met officiële bron";
let n = 0; const id = (p) => `${p}-${String(++n).padStart(3, "0")}`;

const onderhoud = (naam, systeem, o = {}) => ({ id: id("oh"), naam, systeem, interval_km: null, interval_maanden: null, interval_uren: null,
  laatste_datum: null, laatste_km: null, laatste_uren: null, vaste_datum: null, bron: TB, bron_status: "te bevestigen",
  praktijkadvies: "", waarschuw_km: 2000, waarschuw_dagen: 30, actief: true, notities: "", ...o });
const werk = (titel, o = {}) => ({ id: id("w"), datum: null, periode: "", km: null, type: "vervanging", titel, beschrijving: "",
  onderdelen: [], uitvoerder: "", resultaat: "", volgende_actie: "", factuur_ids: [], ...o });
const doc = (titel, type, status, o = {}) => ({ id: id("d"), titel, type, datum: null, status, bestand: null, locatie: "", notities: "", ...o });

const V = {};

// ------------------------------------------------------------------ Multivan
V.multivan = {
  voertuig: {
    slug: "multivan", naam: "Multivan", volledige_naam: "VW Multivan T5 Highline", type: "auto", icoon: "bus", kleur: "#2f6fde",
    merk: "Volkswagen", model: "Multivan T5 (GP)", uitvoering: "Highline", bouwjaar: 2014, brandstof: "diesel",
    teller: { eenheid: "km", waarde: 206000, exact: false, weergave: "206.xxx", datum: "2026-12-23" },
    rol: "Gezinsbus voor 6 en trekwagen voor de boot. Tweedehands gekocht in februari 2025.",
    aangekocht: "2025-02",
    specs: [
      ["Motor", "CFCA 2.0 BiTDI (EA189), Bosch EDC17", true], ["Vermogen", "180 pk / 400 Nm", true], ["Emissie", "Euro 5, met roetfilter", true],
      ["Versnellingsbak", "7-traps DSG DQ500", true], ["Aandrijving", "4Motion (Haldex) met sperdifferentieel achteras", true],
      ["Brandstofsysteem", "Common rail, hogedrukpomp met doseerklep N290, railklep N276", true],
    ].map(([label, waarde, zeker]) => ({ label, waarde, zeker })),
    uitrusting: [
      { naam: "Alpine iLX-F115D", notitie: "Navigatie/multimedia-unit", zeker: true },
      { naam: "17-inch roofmount tv", notitie: "Merk Xtronic, te bevestigen", zeker: false },
      { naam: "Dakrails", notitie: "Bijgeplaatst voor bagage", zeker: true },
      { naam: "Trekhaak", notitie: "Trekt de MasterCraft; te bevestigen: max. trekgewicht", zeker: false },
    ],
    kernwaarde: null,
    presets: ["FUEL", "AIR", "DSG", "ELECTRICAL", "4MOTION", "DPF"],
    aandacht: ["Accu: 11,98 V gemeten bij contact aan (december 2026) = laag, eerst opladen voor verdere metingen."],
    notities: "Sven heeft nog geen enkele vakantie met de Multivan kunnen doen; telkens was er iets defect.",
  },
  onderdelen: [
    { id: "od-n290", naam: "Doseerklep N290 (op hogedrukpomp)", systeem: "brandstof", oem: "VW verkoopt klep niet apart (pomp 03L 130 755 …)", bosch: "0 928 400 706",
      vervang: ["0 928 400 768", "1 462 C00 987 (servicevariant)"], bron: "Afgelezen op eigen klep (30809 7018 = productie/batchcode); vervangnummers volgens verkopers", zekerheid: "bevestigd",
      notities: "Geen officiële bron die de klep aan motorcode CFCA koppelt; het nummer op de eigen klep is de zekerheid. Spoel 3,1 Ω gemeten (normaal ±2,5–3,5 Ω)." },
    { id: "od-hdpomp", naam: "Hogedrukpomp", systeem: "brandstof", oem: "03L 130 755 … (volledig nummer aanvullen)", bosch: "0 445 010 … (aanvullen)", vervang: [], bron: "Diagnosechat 22/12/2026", zekerheid: "onzeker", notities: "" },
    { id: "od-n276", naam: "Drukregelklep rail N276 + raildruksensor", systeem: "brandstof", oem: "", bosch: "aanvullen (dure Bosch, recent vervangen)", vervang: [], bron: "Sven", zekerheid: "waarschijnlijk", notities: "Mogelijke variant- of inleerkwestie: zie hypothese 3 bij P0088." },
    { id: "od-egr", naam: "EGR-module", systeem: "uitlaat", oem: "D-revisie (nummer aanvullen)", bosch: "", vervang: [], bron: "Sven", zekerheid: "bevestigd", notities: "" },
    { id: "od-n75", naam: "Onderdrukklep N75 (turbo-aansturing)", systeem: "lucht", oem: "", bosch: "", vervang: [], bron: "Sven", zekerheid: "waarschijnlijk", notities: "Vacuümslangen N75/tweede klep: verwisseld? (P0299-zoekvolgorde)" },
    { id: "od-mafs", naam: "Luchtmassameter", systeem: "lucht", oem: "", bosch: "", vervang: [], bron: "Sven", zekerheid: "waarschijnlijk", notities: "" },
  ],
  werken: [
    werk("EGR-module vervangen (nu D-revisie)", { systeem: "uitlaat", onderdelen: ["od-egr"] }),
    werk("Roetfilter (DPF) vervangen", { systeem: "uitlaat" }),
    werk("Turbo vervangen (tweedehands) en intercooler", { systeem: "lucht" }),
    werk("Drukleiding intercooler → inlaatspruitstuk vervangen", { systeem: "lucht" }),
    werk("4 verstuivers vervangen", { systeem: "brandstof", resultaat: "Correctiecodes per verstuiver in ECU: gecodeerd? (te controleren)" }),
    werk("Luchtmassameter vervangen", { systeem: "lucht", onderdelen: ["od-mafs"] }),
    werk("Onderdrukklepjes N75 en turbo-aansturing vervangen", { systeem: "lucht", onderdelen: ["od-n75"] }),
    werk("Druksensor en drukregelklep common rail vervangen (Bosch)", { systeem: "brandstof", onderdelen: ["od-n276"] }),
    werk("Motor: compleet draaiend gedeelte met AMC-cilinderkop", { systeem: "motor", type: "reparatie" }),
    werk("Tandwielaangedreven oliepomp", { systeem: "motor" }),
    werk("Distributie vervangen", { systeem: "motor", type: "onderhoud" }),
    werk("Waterpomp vervangen", { systeem: "koeling", type: "onderhoud" }),
    werk("Filters vervangen (incl. brandstoffilter)", { systeem: "onderhoud", type: "onderhoud" }),
    werk("Onderste driehoekdraagarmen vooraan vervangen", { systeem: "onderstel" }),
    werk("Remschijven en -blokken achteraan vervangen", { systeem: "remmen" }),
    werk("Alpine iLX-F115D geplaatst", { systeem: "elektrisch", type: "aanpassing" }),
    werk("17-inch roofmount tv geplaatst", { systeem: "elektrisch", type: "aanpassing" }),
    werk("Dakrails bijgeplaatst", { systeem: "carrosserie", type: "aanpassing" }),
    werk("Diagnose P0088/P0299 met ELM + Car Scanner", { datum: "2026-12-22", type: "controle", systeem: "brandstof",
      beschrijving: "Raildruk volgt tot ±1.600 bar en schiet dan door: gevraagd 1.650 / werkelijk 1.969 bar. Doseerklep geen metaal, spoel 3,1 Ω.",
      uitvoerder: "Sven", resultaat: "Doseerklep N290 besteld (Winparts)", volgende_actie: "Klep monteren + testrit met Log FUEL en Log AIR", onderdelen: ["od-n290"] }),
  ].map((w) => (w.datum ? w : { ...w, periode: "laatste 2 jaar (datum aanvullen)" })),
  onderhoud: [
    onderhoud("Motorolie + filter", "motor", { interval_km: 15000, interval_maanden: 12, praktijkadvies: "LongLife-schema 30.000 km/24 mnd; vast schema 15.000/12 is veiliger voor deze motor." }),
    onderhoud("Brandstoffilter", "brandstof", { interval_km: 60000, interval_maanden: 24, notities: "Vervangen bij 'filters' (laatste 2 jaar): datum aanvullen." }),
    onderhoud("Luchtfilter", "lucht", { interval_km: 60000, interval_maanden: 48 }),
    onderhoud("DSG-olie + filter (DQ500)", "dsg", { interval_km: 60000 }),
    onderhoud("Haldex-olie + filter", "4motion", { interval_km: 60000, interval_maanden: 36 }),
    onderhoud("Remvloeistof", "remmen", { interval_maanden: 24 }),
    onderhoud("Koelvloeistof", "koeling", { interval_maanden: 60, praktijkadvies: "Fabriek: in principe levenslang; praktijk: verversen om de ±5 jaar." }),
    onderhoud("Distributieriem + waterpomp", "motor", { interval_km: 210000, interval_maanden: 60, praktijkadvies: "Praktijk: 120.000–150.000 km of 5 jaar. Recent vervangen: datum/km aanvullen." }),
    onderhoud("Multiriem", "motor", { interval_km: 120000 }),
    onderhoud("Banden (controle diepte/ouderdom, winteruitrusting)", "onderstel", { interval_maanden: 6, praktijkadvies: "Frankrijk loi Montagne: 3PMSF of kettingen/sokken aan boord." }),
    onderhoud("Technische keuring", "keuring", { interval_maanden: 12, bron: "Belgische keuring: jaarlijks voor wagens ouder dan 4 jaar (datum van keuringsbewijs overnemen)" }),
    onderhoud("Airco-onderhoud", "comfort", { interval_maanden: 24 }),
  ],
  documenten: [
    doc("Aankoopdocumenten (februari 2025)", "aankoop", "nog_te_digitaliseren", { datum: "2025-02-01" }),
    doc("Inschrijvingsbewijs", "officieel", "papier", { notities: "Bevat VIN/kenteken: blijft privé, nooit in AI-export." }),
    doc("Keuringsbewijs", "keuring", "nog_te_digitaliseren"),
    doc("Verzekeringsattest", "verzekering", "nog_te_digitaliseren"),
    doc("Facturen werken laatste 2 jaar", "factuur", "nog_te_digitaliseren", { notities: "Later per factuur toevoegen; één factuur kan meerdere werken dekken." }),
    doc("Instructieboekje / onderhoudsboekje", "handleiding", "papier"),
    doc("erWin: brandstofcircuit CFCA", "schema", "verwijzing", { locatie: "erWin (VW), samenvatten met bron, niet kopiëren" }),
    doc("Foto's typeplaatjes en leidingen", "foto", "nog_te_digitaliseren"),
  ],
  storingen: [
    { id: "st-p0088", titel: "Raildruk te hoog", codes: ["P0088"], status: "in_onderzoek", eerste: "2026-12",
      klacht: "Warme motor: accelereren vanaf ±2.500 tpm geeft hevig geschok en plots geen vermogen; kan zelfs snelheid niet houden. Tijdens DPF-regeneratie al vanaf 1.900 tpm bij geringe vermogensvraag.",
      omstandigheden: "Warme motor, volle trek. Regeneratie maakt het erger (na-inspuiting belast het brandstofsysteem).",
      metingen_bekend: [
        "Moment van uitval: gevraagd 1.650 bar, werkelijk 1.969 bar (ELM + Car Scanner, VW-profiel).",
        "Raildruk volgt gevraagd tot ±1.600 bar en schiet daarna door.",
        "Drukregeling (duty) loopt op tot ±50 % en blijft vlak terwijl de druk stijgt: ECU stuurt maximaal bij zonder effect.",
        "Stationair normaal: gevraagd ±229 bar, werkelijk ±250 bar. Brandstoftemperatuur 34 °C (normaal).",
        "22/12 avond: commanded ±1.600 / actual ±1.808 bar bij volle trek (+200–300 bar). P0088 daarna niet meer aanwezig.",
        "Doseerklep N290: spoel 3,1 Ω (normaal ±2,5–3,5 Ω). Geen metaaldeeltjes op de klep.",
      ],
      hypothesen: [
        { tekst: "Doseerklep N290 mechanisch haperend / vast open", zekerheid: "hoog", bewijs: "Regeling op max zonder effect; geen metaal; spoel elektrisch OK", tegen: "Goede weerstand bewijst mechanisch regelen niet" },
        { tekst: "Retourleiding geknikt, verstopt of verkeerd aangesloten", zekerheid: "middel", bewijs: "Overdruk past bij te weinig retour", tegen: "Nog niet nagekeken" },
        { tekst: "Drukregelklep rail N276 defect of verkeerde variant ondanks nieuwe Bosch (of inleerwaarden)", zekerheid: "middel", bewijs: "Recent vervangen", tegen: "" },
        { tekst: "Hogedrukpomp zelf (slijtage klepopening, intern defect)", zekerheid: "laag", bewijs: "", tegen: "Pomp geeft meestal te weinig druk (P0087), geen overdruk; geen metaal" },
      ],
      checklist: [
        { tekst: "Metaalcheck doseerklep", gedaan: true, resultaat: "Geen metaaldeeltjes", datum: "2026-12-22" },
        { tekst: "Spoelweerstand N290 (200 Ω-bereik)", gedaan: true, resultaat: "3,1 Ω", datum: "2026-12-22" },
        { tekst: "Opening pomp controleren met lampje (metaal?)", gedaan: false, resultaat: "", datum: null },
        { tekst: "Isolatie spoel naar massa meten", gedaan: false, resultaat: "", datum: null },
        { tekst: "Warme meting spoel", gedaan: false, resultaat: "", datum: null },
        { tekst: "Retourleidingen doorblazen (1–2 bar, richting tank, bril, tankdop eraf; niet door retour verstuivers of filterhuis)", gedaan: false, resultaat: "", datum: null },
        { tekst: "Retourleidingen volgen: knik/platgedrukt/verkeerd aangesloten (foto + tape + nummer)", gedaan: false, resultaat: "", datum: null },
        { tekst: "Nieuwe doseerklep monteren (schoon, O-ringen met diesel, 2 Nm dan 6,5–7 Nm)", gedaan: false, resultaat: "", datum: null },
        { tekst: "Foutcodes wissen + testrit met Log FUEL en Log AIR", gedaan: false, resultaat: "", datum: null },
        { tekst: "Langere rit incl. regeneratie", gedaan: false, resultaat: "", datum: null },
      ],
      volgende_stap: "Nieuwe doseerklep (Bosch 0 928 400 706) monteren zodra geleverd, daarna testrit met Log FUEL. Succes = werkelijke druk volgt gevraagde ook boven 1.600 bar en geen P0088.",
      conclusie: "", oplossing: "", verificatie: "",
      advies: "Niet vol gas rijden zolang dit open is. Vakantie in huidige toestand afgeraden; met nieuwe klep en geslaagde testrit haalbaar. Vangnet: dieselspecialist reserveren.",
      logboek: [
        { datum: "2026-12-22", tekst: "Diagnose met Claude AI: overdruk boven 1.600 bar, regeling vlak op ±50 %. Doseerklep N290 verdacht." },
        { datum: "2026-12-22", tekst: "Doseerklep besteld bij Winparts (levering vertraagd door PostNL)." },
        { datum: "2026-12-23", tekst: "Depot 79: dossier aangemaakt met alle bekende metingen." },
      ] },
    { id: "st-p0299", titel: "Turbodruk te laag", codes: ["P0299"], status: "open", eerste: "vóór 12/2026",
      klacht: "Gevoel geen 180 pk. Bestond al langer dan P0088.",
      omstandigheden: "Bij volle trek; turbodruk stort in (±1 bar tekort) terwijl gevraagd hoog blijft.",
      metingen_bekend: [
        "Luchtmassa tot ±117 g/s; turbodruk bouwt op. Dip midden grafiek waarschijnlijk overschakelen tussen de twee turbo's.",
        "Gelogde turbodruk was vóór de intercooler ('air cooler inlet').",
        "Log ±48 s: gaspedaal ±60 %, eerst turbodruk weg, daarna raildruk (volgorde onbetrouwbaar: ELM met veel waarden ververst traag).",
        "Intake manifold absolute pressure (standaard-OBD) stopt op 2.550 hPa: meetgrens, geen echte druk.",
        "Charge pressure 72,11 psi bij stilstaande motor klopt niet: omrekenfout of andere grootheid.",
      ],
      hypothesen: [
        { tekst: "Gevolg van ECU-ingreep na overdruk (P0088)", zekerheid: "middel", bewijs: "Gevraagde turbodruk valt weg na raildrukpiek", tegen: "P0299 bestond al eerder" },
        { tekst: "Apart boostlek (intercooler, slangen, klemmen)", zekerheid: "middel", bewijs: "Bestond al langer", tegen: "" },
        { tekst: "Vacuümslangen N75/tweede klep verwisseld of lek; actuatoren/omschakelklep biturbo; vacuümpomp", zekerheid: "laag", bewijs: "", tegen: "" },
        { tekst: "Tweedehands turbo", zekerheid: "laag", bewijs: "", tegen: "Bouwt druk op tot ±117 g/s luchtmassa" },
      ],
      checklist: [
        { tekst: "Sensorcheck motor uit: alle drukken ±1.000 hPa", gedaan: false, resultaat: "", datum: null },
        { tekst: "Aparte luchtlog (Log AIR) na herstel P0088", gedaan: false, resultaat: "", datum: null },
        { tekst: "Vacuümslangen volgen (dun) en vergelijken met schema", gedaan: false, resultaat: "", datum: null },
        { tekst: "Rooktest inlaatsysteem laten doen", gedaan: false, resultaat: "", datum: null },
      ],
      volgende_stap: "Eerst P0088 oplossen. Dan Log AIR: als P0299 verdwijnt was het een gevolg; zo niet, zoekvolgorde boostlek + rooktest.",
      conclusie: "", oplossing: "", verificatie: "", advies: "",
      logboek: [{ datum: "2026-12-22", tekst: "Onderscheid nog te maken: gevolg overdruk of apart boostlek." }] },
  ],
  metingen: [],
  beslissingen: [
    { id: "b-001", datum: "2026-12-22", onderwerp: "AI in diagnose-app", keuze: "Nog geen OpenRouter/AI-API", reden: "Eerst bus herstellen en diagnose bewijzen; regels detecteren, AI legt uit", vervolg: "" },
    { id: "b-002", datum: "2026-12-23", onderwerp: "Kilometerstand", keuze: "Handmatig bijwerken (206.xxx)", reden: "ELM-uitlezing alleen als betrouwbaar", vervolg: "Exacte stand invullen" },
  ],
};

// ------------------------------------------------------------------ Capri
V.capri = {
  voertuig: {
    slug: "capri", naam: "Capri", volledige_naam: "Ford Capri Premium", type: "auto", icoon: "ev", kleur: "#15a37a",
    merk: "Ford", model: "Capri (elektrisch)", uitvoering: "Premium", bouwjaar: 2025, brandstof: "elektrisch",
    teller: { eenheid: "km", waarde: null, exact: false, weergave: "", datum: null },
    rol: "Bedrijfswagen van Eurofleet Consult. Niet geschikt voor 6 personen of de boot.",
    specs: [
      ["Aandrijving", "Volledig elektrisch", true], ["Accupakket", "Capaciteit te bevestigen (kWh)", false],
      ["Eigendom", "Werkgever Eurofleet Consult (lease/bedrijfswagen)", true], ["App", "FordPass", true],
    ].map(([label, waarde, zeker]) => ({ label, waarde, zeker })),
    uitrusting: [],
    kernwaarde: { naam: "Laadstand", eenheid: "%", preset: "LAADSTAND" },
    presets: ["LAADSTAND"],
    aandacht: ["Laadstand komt nog handmatig: FordConnect-ontwikkelaarsregistratie lukte niet (13/12/2026)."],
    notities: "Onderhoud en keuring lopen mogelijk via Eurofleet/leasemaatschappij: te bevestigen.",
  },
  onderdelen: [], werken: [],
  onderhoud: [
    onderhoud("Ford onderhoudsbeurt", "algemeen", { interval_km: 30000, interval_maanden: 24, notities: "Via werkgever/lease? Te bevestigen." }),
    onderhoud("Remvloeistof", "remmen", { interval_maanden: 24 }),
    onderhoud("Interieurfilter", "comfort", { interval_maanden: 12 }),
    onderhoud("Banden (diepte, wissel zomer/winter)", "onderstel", { interval_maanden: 6 }),
    onderhoud("Software-updates (FordPass/OTA)", "elektrisch", { interval_maanden: 3, waarschuw_dagen: 7 }),
  ],
  documenten: [
    doc("Bedrijfswagen-/leasecontract", "aankoop", "verwijzing", { locatie: "Eurofleet" }),
    doc("Verzekeringsattest", "verzekering", "nog_te_digitaliseren"),
    doc("Laadpas en laadkabels", "overig", "verwijzing"),
  ],
  storingen: [], metingen: [], beslissingen: [],
};

// ------------------------------------------------------------------ Camper
V.camper = {
  voertuig: {
    slug: "camper", naam: "Sovereign", volledige_naam: "McLouis Sovereign 481G", type: "camper", icoon: "camper", kleur: "#c9822b",
    merk: "McLouis", model: "Sovereign 481G (half-integraal)", uitvoering: "", bouwjaar: 2021, brandstof: "diesel",
    teller: { eenheid: "km", waarde: null, exact: false, weergave: "", datum: null },
    rol: "Camper voor het gezin; reserve-vervoer naar de Pyreneeën als de Multivan niet hersteld is.",
    specs: [
      ["Type", "Half-integraal (geen Carat)", true], ["Motor", "160 pk diesel", true], ["Versnellingsbak", "Automaat", true],
      ["Basis", "Fiat Ducato (te bevestigen)", false],
    ].map(([label, waarde, zeker]) => ({ label, waarde, zeker })),
    uitrusting: [
      { naam: "Fietsendrager voor 4 fietsen", notitie: "Optie", zeker: true }, { naam: "Grote luifel", notitie: "", zeker: true },
      { naam: "Zonnepaneel", notitie: "", zeker: true }, { naam: "Trigas-alarm", notitie: "", zeker: true },
      { naam: "Vierseizoensbanden met sneeuwvlok (3PMSF)", notitie: "Ok voor loi Montagne", zeker: true },
    ],
    kernwaarde: null, presets: ["ELECTRICAL"], aandacht: [], notities: "",
  },
  onderdelen: [], werken: [],
  onderhoud: [
    onderhoud("Onderhoudsbeurt basisvoertuig", "motor", { interval_km: 45000, interval_maanden: 12 }),
    onderhoud("Vochtcontrole opbouw (dichtheidsgarantie)", "opbouw", { interval_maanden: 12, praktijkadvies: "Jaarlijks verplicht voor de dichtheidsgarantie van de meeste bouwers." }),
    onderhoud("Gasinstallatie nazicht + slangen/drukregelaar", "gas", { interval_maanden: 24, praktijkadvies: "Gasslang en regelaar: vervangdatum staat erop gedrukt." }),
    onderhoud("Trigas-/rookmelder testen", "veiligheid", { interval_maanden: 12 }),
    onderhoud("Watersysteem ontsmetten / winterklaar (aftappen)", "water", { interval_maanden: 12 }),
    onderhoud("Zonnepaneel reinigen + laadregelaar check", "elektrisch", { interval_maanden: 12 }),
    onderhoud("Luifel nazicht", "opbouw", { interval_maanden: 12 }),
    onderhoud("Banden: ouderdom (max ±6 jaar) en druk", "onderstel", { interval_maanden: 6 }),
    onderhoud("Technische keuring", "keuring", { interval_maanden: 12, bron: "Belgische keuring: datum van keuringsbewijs overnemen" }),
  ],
  documenten: [doc("Inschrijvingsbewijs", "officieel", "papier"), doc("Verzekeringsattest", "verzekering", "nog_te_digitaliseren"), doc("Handleiding opbouw McLouis", "handleiding", "papier"), doc("Garantieboekje vochtcontrole", "keuring", "papier")],
  storingen: [], metingen: [], beslissingen: [],
};

// ------------------------------------------------------------------ Boot
V.boot = {
  voertuig: {
    slug: "boot", naam: "ProStar", volledige_naam: "MasterCraft ProStar 190", type: "boot", icoon: "boot", kleur: "#1b8fb8",
    merk: "MasterCraft", model: "ProStar 190", uitvoering: "", bouwjaar: 2000, brandstof: "benzine",
    teller: { eenheid: "uur", waarde: null, exact: false, weergave: "", datum: null },
    rol: "Ski-/wakeboot; getrokken door de Multivan.",
    specs: [["Motor", "Inboard benzine (type en vermogen te bevestigen)", false], ["Trailer", "Boottrailer (gegevens aanvullen)", false]]
      .map(([label, waarde, zeker]) => ({ label, waarde, zeker })),
    uitrusting: [], kernwaarde: { naam: "Motoruren", eenheid: "uur", preset: "MOTORUREN" }, presets: ["MOTORUREN"], aandacht: [], notities: "Onderhoud per seizoen en per motoruren in plaats van kilometers.",
  },
  onderdelen: [], werken: [],
  onderhoud: [
    onderhoud("Motorolie + filter", "motor", { interval_uren: 50, interval_maanden: 12 }),
    onderhoud("Impeller (koelwaterpomp)", "koeling", { interval_maanden: 24, interval_uren: 100 }),
    onderhoud("Winterklaar maken (aftappen, conserveren)", "seizoen", { interval_maanden: 12, praktijkadvies: "Elk najaar vóór de eerste vorst." }),
    onderhoud("Seizoensstart: accu, bougies, riemen, lekcheck", "seizoen", { interval_maanden: 12 }),
    onderhoud("Trailer: wiellagers, banden, verlichting", "trailer", { interval_maanden: 12 }),
    onderhoud("Trailer: keuring (indien vereist voor gewicht)", "keuring", { interval_maanden: 12, bron: "Te bevestigen of de trailer keuringsplichtig is" }),
  ],
  documenten: [doc("Eigendomsbewijs boot", "aankoop", "papier"), doc("Inschrijving trailer", "officieel", "papier"), doc("Verzekering boot", "verzekering", "nog_te_digitaliseren")],
  storingen: [], metingen: [], beslissingen: [],
};

const dir = new URL("./data/", import.meta.url);
mkdirSync(dir, { recursive: true });
for (const [slug, v] of Object.entries(V)) writeFileSync(new URL(`${slug}.json`, dir), JSON.stringify(v, null, 2) + "\n");
writeFileSync(new URL("volgorde.json", dir), JSON.stringify(Object.keys(V)) + "\n");
console.log("seed geschreven:", Object.keys(V).join(", "));
