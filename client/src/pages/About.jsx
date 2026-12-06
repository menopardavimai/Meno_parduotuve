import "./About.css";

const About = () => {
  return (
    <section className="about-container" aria-labelledby="about-heading">
      <div className="about-description-box">
        <h2 id="about-heading">Apie platformą</h2>
        <p>
          Mūsų platforma veikia tiesioginio pardavimo principu, kuris suteikia
          visišką laisvę tiek kūrėjui, tiek meno ieškotojui. Kiekvienas
          menininkas čia tampa savo asmeninės galerijos šeimininku – jis gali
          savarankiškai, be jokių sudėtingų sutarčių ar tarpininkų, įkelti savo
          unikalius kūrinius, nustatyti jų vertę ir bendrauti su pirkėjais
          tiesiogiai. Šis modelis užtikrina maksimalų proceso lengvumą ir
          skaidrumą: menas išlaiko savo aukštą vertę bei autorystę, tačiau pats
          kelias nuo kūrėjo dirbtuvės iki naujųjų namų sienų tampa paprastas,
          greitas ir prieinamas kiekvienam, vertinančiam tikrumą.
        </p>
      </div>
    </section>
  );
};

export default About;
