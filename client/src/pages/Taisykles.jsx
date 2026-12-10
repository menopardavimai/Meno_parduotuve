import React, { useState, useEffect } from "react";
import { Link, useSearchParams, useLocation } from "react-router-dom";
import "./Taisykles.css";

const TABS = [
  { id: "taisykles", label: "Naudojimo taisyklės" },
  { id: "privatumas", label: "Privatumo politika (BDAR)" },
  { id: "grazinimas", label: "Grąžinimo ir ginčų tvarka" },
];

const resolveInitialTab = (pathname, searchParams) => {
  const queryTab = searchParams.get("skyrius");
  if (queryTab === "privatumas" || pathname.includes("privatumo")) {
    return "privatumas";
  }
  if (queryTab === "grazinimas" || pathname.includes("grazinimo")) {
    return "grazinimas";
  }
  return "taisykles";
};

const Taisykles = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const [activeTab, setActiveTab] = useState(() =>
    resolveInitialTab(location.pathname, searchParams),
  );

  useEffect(() => {
    setActiveTab(resolveInitialTab(location.pathname, searchParams));
  }, [location.pathname, searchParams]);

  const handleTabChange = (tabId) => {
    setActiveTab(tabId);
    if (tabId === "taisykles") {
      setSearchParams({}, { replace: true });
    } else {
      setSearchParams({ skyrius: tabId }, { replace: true });
    }
  };

  return (
    <div className="taisykles-container">
      <div className="taisykles-card">
        <div className="taisykles-header">
          <span className="taisykles-tag">Teisinė informacija</span>
          <h1>
            {activeTab === "taisykles" && "Platformos naudojimo taisyklės"}
            {activeTab === "privatumas" && "Privatumo politika (BDAR)"}
            {activeTab === "grazinimas" && "Grąžinimo ir ginčų tvarka"}
          </h1>
          <p className="taisykles-updated">
            Galioja nuo 2026 m. gruodžio 10 d.
          </p>

          <div className="taisykles-company-box">
            <strong>Platformos valdytojo rekvizitai:</strong>
            <span>
              [Įmonės pavadinimas, pvz., MB „Meno Galerija“] • Įmonės kodas:{" "}
              [XXXXXXXXX] • Buveinės adresas: [Adresas, Kaunas, Lietuva] • El.
              paštas: [info@menogalerija.lt]
            </span>
          </div>

          <div className="taisykles-tabs" role="tablist">
            {TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={activeTab === tab.id}
                className={`taisykles-tab-btn ${
                  activeTab === tab.id ? "active" : ""
                }`}
                onClick={() => handleTabChange(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {activeTab === "taisykles" && (
          <div className="taisykles-body">
            <section className="taisykles-section">
              <h2>1. Bendrosios nuostatos</h2>
              <p>
                „Meno Galerija“ yra internetinė platforma (angl.{" "}
                <em>marketplace</em>), skirta menininkams pristatyti ir parduoti
                savo originalius kūrinius, o lankytojams – juos peržiūrėti ir
                saugiai įsigyti. Registruodamiesi platformoje, įkeldami kūrinius
                arba pateikdami užsakymą, jūs patvirtinate, kad susipažinote su
                šiomis taisyklėmis ir įsipareigojate jų laikytis.
              </p>
            </section>

            <section className="taisykles-section">
              <h2>2. Paskyra ir menininko profilis</h2>
              <ul>
                <li>
                  Kurdami paskyrą privalote pateikti teisingus ir aktualius
                  duomenis (vardą ar slapyvardį, el. pašto adresą).
                </li>
                <li>
                  Draudžiama apsimesti kitu asmeniu, naudoti svetimas profilio
                  nuotraukas ar skelbti klaidinančią informaciją apie kūrybą.
                </li>
                <li>
                  Naudotojas atsako už savo prisijungimo duomenų saugumą ir
                  visus veiksmus, atliktus naudojantis jo paskyra.
                </li>
              </ul>
            </section>

            <section className="taisykles-section">
              <h2>3. Kūrinių įkėlimas ir autorių teisės</h2>
              <ul>
                <li>
                  Menininkas gali kelti tik tuos darbus, kurių autorius yra pats
                  arba kuriuos turi teisėtą teisę parduoti.
                </li>
                <li>
                  Kiekvienas skelbimas turi atitikti realybę: nurodoma tiksli
                  kaina, matmenys, žanras, aprašymas ir kokybiškos nuotraukos
                  (iki 3 vnt.).
                </li>
                <li>
                  Draudžiama publikuoti nelegalų, smurtą ar neapykantą
                  skatinantį, įžeidžiantį ar autorių teises pažeidžiantį turinį.
                  Platformos administracija turi teisę pašalinti taisykles
                  pažeidžiančius skelbimus ar apriboti paskyros veikimą.
                </li>
              </ul>
            </section>

            <section className="taisykles-section">
              <h2>4. Atsiskaitymai, pirkėjo apsauga ir pristatymas</h2>
              <ul>
                <li>
                  Atsiskaitymai platformoje vykdomi per sertifikuotą mokėjimų
                  paslaugų teikėją <strong>Stripe Connect</strong>. Galutinę
                  užsakymo sumą sudaro kūrinio kaina, pasirinkto pristatymo
                  mokestis ir pirkėjo apsaugos mokestis (5 % nuo kūrinio kainos
                  + 0,70 €).
                </li>
                <li>
                  Pirkėjo sumokėtos lėšos yra saugiai sulaikomos iki to momento,
                  kol pirkėjas savo profilyje patvirtina kūrinio gavimą arba
                  pasibaigia automatinio lėšų atlaisvinimo terminas.
                </li>
                <li>
                  Pardavėjas įsipareigoja saugiai supakuoti įsigytą kūrinį,
                  sugeneruoti siuntos lipduką (arba nurodyti sekimo kodą) ir
                  išsiųsti jį pasirinktu kurjeriu per 3 darbo dienas.
                </li>
              </ul>
            </section>

            <section className="taisykles-section">
              <h2>5. Profilio ir kūrinių iškėlimas</h2>
              <ul>
                <li>
                  Naudotojas gali užsakyti savo profilio arba neparduoto kūrinio
                  iškėlimą pasirinktam laikotarpiui (7 arba 14 dienų), kad jie
                  būtų rodomi aukščiau sąrašuose ir pagrindiniame puslapyje.
                </li>
                <li>
                  Iškėlimas galioja iki nurodytos galiojimo datos pabaigos, o
                  jai pasibaigus turinys automatiškai rodomas bendra tvarka.
                </li>
              </ul>
            </section>

            <section className="taisykles-section">
              <h2>6. Baigiamosios nuostatos</h2>
              <p>
                Platforma gali būti nuolat tobulinama, todėl taisyklės gali būti
                atnaujinamos. Nauja taisyklių redakcija įsigalioja nuo jos
                paskelbimo šiame puslapyje momento.
              </p>
            </section>
          </div>
        )}

        {activeTab === "privatumas" && (
          <div className="taisykles-body">
            <section className="taisykles-section">
              <h2>1. Bendrosios BDAR nuostatos</h2>
              <p>
                Ši privatumo politika paaiškina, kaip „Meno Galerija“ renka,
                naudoja ir saugo jūsų asmens duomenis vadovaujantis Europos
                Sąjungos Bendruoju duomenų apsaugos reglamentu (BDAR / GDPR) ir
                Lietuvos Respublikos teisės aktais.
              </p>
            </section>

            <section className="taisykles-section">
              <h2>2. Kokius asmens duomenis renkame</h2>
              <ul>
                <li>
                  <strong>Paskyros duomenys:</strong> vardas arba slapyvardis,
                  el. pašto adresas, užšifruotas slaptažodis, profilio
                  nuotrauka, kūrybinė biografija, telefono numeris.
                </li>
                <li>
                  <strong>Siuntimo ir užsakymų duomenys:</strong> pirkėjo ir
                  menininko (siuntėjo) adresas, pašto kodas, pasirinktas
                  paštomatas, siuntos sekimo kodas ir užsakymo istorija.
                </li>
                <li>
                  <strong>Mokėjimų duomenys:</strong> mokėjimo kortelių duomenų
                  platforma nesaugo – juos tiesiogiai ir saugiai tvarko{" "}
                  <strong>Stripe Payments Europe, Ltd.</strong>
                </li>
              </ul>
            </section>

            <section className="taisykles-section">
              <h2>3. Duomenų perdavimas paslaugų teikėjams</h2>
              <p>
                Užsakymų įvykdymui būtini duomenys perduodami tik patikimiems
                partneriams:
              </p>
              <ul>
                <li>
                  <strong>Stripe:</strong> mokėjimų surinkimui ir išmokėjimų
                  menininkams vykdymui (<em>Stripe Connect</em>).
                </li>
                <li>
                  <strong>Swotzy ir kurjerių tarnybos</strong> (Omniva, DPD, LP
                  Express / Unisend, Venipak): siuntos lipdukų formavimui ir
                  pristatymui.
                </li>
                <li>
                  <strong>Cloudinary:</strong> kūrinių ir profilio nuotraukų
                  saugojimui.
                </li>
              </ul>
            </section>

            <section className="taisykles-section">
              <h2>4. Duomenų saugojimas ir jūsų teisės</h2>
              <p>
                Naršyklėje naudojama vietinė saugykla (<em>localStorage</em>)
                tik prisijungimo sesijai palaikyti. Jūs turite teisę bet kada
                peržiūrėti ar atnaujinti savo duomenis profilyje, prašyti jų
                kopijos arba pareikalauti ištrinti paskyrą susisiekus su
                platformos administracija.
              </p>
            </section>
          </div>
        )}

        {activeTab === "grazinimas" && (
          <div className="taisykles-body">
            <section className="taisykles-section">
              <h2>1. 14 dienų grąžinimo teisė ir išimtys</h2>
              <p>
                Vadovaujantis Lietuvos Respublikos Civiliniu kodeksu, pirkėjas
                turi teisę per 14 kalendorinių dienų nuo kūrinio gavimo
                atsisakyti nuotoliniu būdu sudarytos pirkimo–pardavimo
                sutarties, išskyrus įstatyme numatytas išimtis (pvz., kai
                kūrinys sukurtas pagal individualų pirkėjo užsakymą, LR CK
                6.228¹⁰ str. 2 d. 3 p.). Grąžinamas kūrinys turi būti
                nesugadintas ir saugiai supakuotas.
              </p>
            </section>

            <section className="taisykles-section">
              <h2>2. Gavimo patvirtinimas ir automatinis lėšų atlaisvinimas</h2>
              <ul>
                <li>
                  Gavęs kūrinį, pirkėjas savo profilyje (skiltyje „Mano įsigyti
                  kūriniai“) paspaudžia mygtuką{" "}
                  <strong>„Patvirtinti gavimą“</strong>, po kurio lėšos
                  nedelsiant pervedamos menininkui.
                </li>
                <li>
                  Jei pirkėjas per <strong>10 kalendorinių dienų</strong> nuo
                  siuntos išsiuntimo dienos nepatvirtina gavimo ir neatidaro
                  ginčo, sistema automatiškai patvirtina užsakymo įvykdymą ir
                  perveda lėšas menininkui.
                </li>
              </ul>
            </section>

            <section className="taisykles-section">
              <h2>3. Ginčų ir pretenzijų nagrinėjimo tvarka</h2>
              <ul>
                <li>
                  Jei kūrinys pristatytas apgadintas, neatitinka aprašymo arba
                  nebuvo pristatytas, pirkėjas iki automatinio lėšų atlaisvinimo
                  termino pabaigos savo profilyje gali paspausti{" "}
                  <strong>„Pranešti apie problemą (Ginčas)“</strong>.
                </li>
                <li>
                  Atidarius ginčą, lėšų pervedimas menininkui automatiškai
                  sustabdomas, o apie pretenziją informuojamas tiek menininkas,
                  tiek platformos administracija.
                </li>
                <li>
                  Išsprendus ginčą (susitarus dėl grąžinimo arba kompensacijos),
                  lėšos grąžinamos pirkėjui arba išmokamos menininkui.
                </li>
              </ul>
            </section>
          </div>
        )}

        <div className="taisykles-footer">
          <Link to="/" className="btn-taisykles-back">
            ← Grįžti į pagrindinį puslapį
          </Link>
        </div>
      </div>
    </div>
  );
};

export default Taisykles;
