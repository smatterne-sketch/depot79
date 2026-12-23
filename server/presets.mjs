// Log-presets (Design §5). Status: "actief" = werkt volledig (instructie → CSV-import → analyse),
// "checklist" = handmatige checklist werkt nu, "voorzien" = beschreven, nog niet meetbaar.
// Car Scanner-namen komen uit echte EA189-logs (profiel "PQ35, PQ46: Diesel DPF var.10: EA189").

export const PRESETS = {
  FUEL: {
    id: "FUEL", naam: "Log FUEL", status: "actief", voertuigen: ["multivan"],
    doel: "Raildruk gevraagd vs. werkelijk volgen en zien of de drukregeling nog effect heeft (P0088).",
    waarden: [
      { naam: "Toerental", carscanner: "Engine RPM" },
      { naam: "Gaspedaal %", carscanner: "Absolute pedal position D" },
      { naam: "Raildruk werkelijk", carscanner: "[ECM] Fuel pressure (high) actual" },
      { naam: "Raildruk gevraagd", carscanner: "[ECM] Fuel pressure (high) commanded" },
      { naam: "Drukregeling %", carscanner: "[ECM] Fuel pressure regulator" },
      { naam: "Koelvloeistoftemperatuur", carscanner: "Engine coolant temperature" },
    ],
    extra: "Optioneel als 7e waarde: Vehicle speed (onderscheid schakelen vs. vermogensverlies). Max 4–6 waarden houdt de ELM snel.",
    vooraf: ["Motor warm (koelvloeistof ≥ 80 °C)", "Accu geladen (contact aan ≥ 12,2 V)", "Car Scanner dicht (t5live) of alleen deze waarden geselecteerd (Car Scanner)", "Passagier bedient de iPad, of je kijkt pas achteraf"],
    instructie: "DSG in Tiptronic, 3e versnelling. Rustig optrekken van 1.500 naar 4.000 tpm, alleen waar het veilig en legaal kan. 2–3 keer herhalen met rust ertussen.",
    veiligheid: "Bij bekende overdruk (P0088) NIET herhaald vol gas: druk tot bijna 2.000 bar belast pomp en nieuwe verstuivers. Stop bij schokken.",
    regels: ["R1 raildruk > 100 bar boven gevraagd = overdruk", "R3 drukregeling vlak op maximum terwijl druk te hoog blijft = mechanisch spoor", "R7 gevraagde druk valt plots weg na piek = ECU-ingreep (gevolg, geen oorzaak)", "R2 raildruk te laag", "R8 toerental valt terug bij ingedrukt gas"],
    grafieken: ["rail", "toeren"],
  },
  AIR: {
    id: "AIR", naam: "Log AIR", status: "actief", voertuigen: ["multivan"],
    doel: "Turbodruk gevraagd vs. werkelijk, vóór én na de intercooler, en luchtmassa (P0299: gevolg van ECU-ingreep of apart boostlek?).",
    waarden: [
      { naam: "Toerental", carscanner: "Engine RPM" },
      { naam: "Gaspedaal %", carscanner: "Absolute pedal position D" },
      { naam: "Turbodruk gevraagd", carscanner: "[ECM] Boost pressure commanded" },
      { naam: "Druk vóór intercooler", carscanner: "[ECM] Boost pressure: air cooler inlet pressure, raw value" },
      { naam: "Druk na intercooler", carscanner: "Intake manifold absolute pressure" },
      { naam: "Luchtmassa", carscanner: "[ECM] Air mass at air mass meter 1" },
    ],
    extra: "Let op: 'Intake manifold absolute pressure' (standaard-OBD) stopt bij 2.550 hPa. Een vlakke lijn daar is de meetgrens, geen echte druk.",
    vooraf: ["Sensorcheck motor uit, contact aan: alle drukken ±1.000 hPa (log 10 s mee)", "Motor warm", "Car Scanner dicht (t5live) of alleen deze waarden geselecteerd (Car Scanner)", "Passagier bedient de iPad, of je kijkt pas achteraf"],
    instructie: "Eerst 10 s contact aan, motor uit (sensorcheck). Dan warme motor, Tiptronic 3e versnelling, rustig optrekken 1.500–4.000 tpm waar veilig en legaal. 2–3 keer.",
    veiligheid: "Zolang P0088 open is: niet herhaald vol gas. Stop bij schokken of noodloop.",
    regels: ["A0 sensorcheck: motor uit, alle drukken ±1.000 hPa", "A1 na intercooler > 200 mbar lager dan vóór = lek/verstopping intercooler of slangen", "R6 turbodruk > 200 mbar onder gevraagd (beide onder gevraagd = turbo/aansturing)", "R5 overboost", "R7 gevraagde druk valt weg = ECU-ingreep"],
    grafieken: ["boost", "toeren"],
  },
  DSG: {
    id: "DSG", naam: "Log DSG", status: "voorzien", voertuigen: ["multivan"],
    doel: "Schakelmoment onderscheiden van vermogensverlies.",
    waarden: [{ naam: "Toerental" }, { naam: "Voertuigsnelheid" }, { naam: "Versnelling (indien beschikbaar)" }, { naam: "Gaspedaal %" }, { naam: "DSG-olietemperatuur (indien beschikbaar)" }],
    instructie: "Volgt. Regel: tpm daalt + snelheid stijgt/gelijk = schakelmoment; tpm én snelheid dalen bij gas = vermogensverlies.",
    regels: ["R8 met snelheid als schakelfilter (werkt al bij FUEL/AIR als je Vehicle speed meelogt)"],
  },
  ELECTRICAL: {
    id: "ELECTRICAL", naam: "Log ELECTRICAL", status: "checklist", voertuigen: ["multivan", "camper"],
    doel: "Lage spanning en sensoruitval herkennen vóór je foutcodes gaat jagen.",
    waarden: [{ naam: "Accuspanning" }, { naam: "Toerental" }, { naam: "Koelvloeistoftemperatuur" }, { naam: "Foutcodes" }],
    instructie: "Nu als handmatige check. Regel: spanning contact aan duidelijk onder ±12 V = eerst laden, rare foutcodes mogelijk.",
    checklist: ["Spanning motor uit, contact aan (V) noteren", "Spanning stationair (V) noteren: normaal 13,8–14,5 V", "Foutcodes uitgelezen en genoteerd", "Accupolen/massa visueel in orde"],
    regels: ["Contact aan < 12,2 V = laden voor verdere diagnose (gemeten 11,98 V in december 2026)"],
  },
  "4MOTION": {
    id: "4MOTION", naam: "Log 4MOTION/SPER", status: "checklist", voertuigen: ["multivan"],
    doel: "Werking 4Motion (Haldex) en sperdifferentieel vastleggen. Haldex/sper zijn niet betrouwbaar via standaard-OBD uit te lezen: dat tonen we eerlijk, met handmatige checklist.",
    waarden: [{ naam: "Niet beschikbaar via standaard-OBD (Haldex/sper)" }],
    instructie: "Handmatige checklist, bij voorkeur op losse ondergrond of sneeuw, met foto/video.",
    checklist: ["Sper aan/uit geschakeld, lampje gedrag genoteerd", "Geluid bij draaien/aanzetten (ja/nee, beschrijving)", "Ondergrond (asfalt/gravel/sneeuw/gras)", "Achterwielen trekken mee bij wielspin vooraan", "Foto/video gemaakt", "Haldex-olie onderhoudsstatus gecontroleerd"],
    regels: ["Geen verzonnen meetwaarden: alleen wat je zelf ziet/hoort"],
  },
  DPF: {
    id: "DPF", naam: "Log DPF", status: "voorzien", voertuigen: ["multivan"],
    doel: "Regeneraties volgen; herhaald afgebroken regeneratie door noodloop = risico volle filter.",
    waarden: [{ naam: "Roetbelading" }, { naam: "Regeneratiestatus" }, { naam: "Uitlaattemperaturen" }, { naam: "Toerental" }, { naam: "Snelheid" }],
    instructie: "Volgt zodra bekend is welke DPF-waarden de ECU geeft (t5live 0.7 leest 114E roet gemeten en 1156 km sinds regeneratie, nog niet getoetst).",
    regels: ["Regeneratie herhaald afgebroken door noodloop = risico volle filter"],
  },
  LAADSTAND: {
    id: "LAADSTAND", naam: "Laadstand", status: "handmatig", voertuigen: ["capri"],
    doel: "Laadpercentage van het grote accupakket opvolgen (niet de 12V).",
    eenheid: "%", instructie: "Lees het percentage af in FordPass of in de auto en noteer het. Automatische koppeling (FordConnect) bestaat nog niet.",
  },
  MOTORUREN: {
    id: "MOTORUREN", naam: "Motoruren", status: "handmatig", voertuigen: ["boot"],
    doel: "Motoruren noteren: de teller voor onderhoud van de boot.", eenheid: "uur",
    instructie: "Lees de urenteller op het dashboard af.",
  },
};

export const presetLijst = () => Object.values(PRESETS);
