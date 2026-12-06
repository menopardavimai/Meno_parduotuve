import React from "react";
import { Link } from "react-router-dom";
import "./Taisykles.css";

const Taisykles = () => {
  return (
    <div className="taisykles-container">
      <div className="taisykles-card">
        <div className="taisykles-header">
          <span className="taisykles-tag">Informacija naudotojams</span>
          <h1>Platformos naudojimo taisyklės</h1>
          <p className="taisykles-updated">Galioja nuo 2026 m. gruodžio 6 d.</p>
        </div>

        <div className="taisykles-body">
          <section className="taisykles-section">
            <h2>1. Bendrosios nuostatos</h2>
            <p>
              „Meno Galerija“ yra internetinė platforma, skirta menininkams
              pristatyti ir parduoti savo originalius kūrinius, o lankytojams –
              juos peržiūrėti ir įsigyti. Registruodamiesi platformoje, įkeldami
              kūrinius arba pateikdami užsakymą, jūs patvirtinate, kad
              susipažinote su šiomis taisyklėmis ir įsipareigojate jų laikytis.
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
                Naudotojas atsako už savo prisijungimo duomenų saugumą ir visus
                veiksmus, atliktus naudojantis jo paskyra.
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
                kaina, matmenys, žanras, aprašymas ir kokybiškos nuotraukos (iki
                3 vnt.).
              </li>
              <li>
                Draudžiama publikuoti nelegalų, smurtą ar neapykantą skatinantį,
                įžeidžiantį ar autorių teises pažeidžiantį turinį. Platformos
                administracija turi teisę pašalinti taisykles pažeidžiančius
                skelbimus ar apriboti paskyros veikimą.
              </li>
            </ul>
          </section>

          <section className="taisykles-section">
            <h2>4. Pirkimas ir pristatymas</h2>
            <ul>
              <li>
                Pateikdamas užsakymą, pirkėjas nurodo tikslius kontaktinius ir
                pristatymo duomenis bei pasirenka siuntimo būdą.
              </li>
              <li>
                Pardavėjas įsipareigoja saugiai supakuoti įsigytą kūrinį,
                išsiųsti jį pasirinktu kurjeriu ir profilio skiltyje pažymėti
                siuntos būseną bei sekimo kodą (jei taikoma).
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
                Iškėlimas galioja iki nurodytos galiojimo datos pabaigos, o jai
                pasibaigus turinys automatiškai rodomas bendra tvarka.
              </li>
            </ul>
          </section>

          <section className="taisykles-section">
            <h2>6. Asmens duomenų apsauga</h2>
            <p>
              Registracijos ir užsakymų metu pateikti asmens duomenys (vardas,
              el. paštas, telefono numeris, pristatymo adresas) naudojami tik
              paskyros administravimui, užsakymų įvykdymui ir komunikacijai tarp
              pirkėjo bei pardavėjo. Duomenys nėra perduodami tretiesiems
              asmenims, išskyrus atvejus, kai tai būtina siuntos pristatymui
              arba numatyta teisės aktuose.
            </p>
          </section>

          <section className="taisykles-section">
            <h2>7. Baigiamosios nuostatos</h2>
            <p>
              Platforma gali būti nuolat tobulinama, todėl taisyklės gali būti
              atnaujinamos. Nauja taisyklių redakcija įsigalioja nuo jos
              paskelbimo šiame puslapyje momento.
            </p>
          </section>
        </div>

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
