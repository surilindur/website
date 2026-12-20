import { dataFactory } from "@/logic/helpers";

const SACHEM = "http://bioinfo.uochb.cas.cz/rdf/v1.0/sachem#";

const sachem = {
  aromaticityMode: dataFactory.namedNode(`${SACHEM}aromaticityMode`),
  chargeMode: dataFactory.namedNode(`${SACHEM}chargeMode`),
  compound: dataFactory.namedNode(`${SACHEM}compound`),
  cutoff: dataFactory.namedNode(`${SACHEM}cutoff`),
  exactSearch: dataFactory.namedNode(`${SACHEM}exactSearch`),
  isotopeMode: dataFactory.namedNode(`${SACHEM}isotopeMode`),
  query: dataFactory.namedNode(`${SACHEM}query`),
  radicalMode: dataFactory.namedNode(`${SACHEM}radicalMode`),
  score: dataFactory.namedNode(`${SACHEM}score`),
  scoredSubstructureSearch: dataFactory.namedNode(`${SACHEM}scoredSubstructureSearch`),
  searchMode: dataFactory.namedNode(`${SACHEM}searchMode`),
  similarityRadius: dataFactory.namedNode(`${SACHEM}similarityRadius`),
  similaritySearch: dataFactory.namedNode(`${SACHEM}similaritySearch`),
  stereoMode: dataFactory.namedNode(`${SACHEM}stereoMode`),
  substructureSearch: dataFactory.namedNode(`${SACHEM}substructureSearch`),
  tautomerMode: dataFactory.namedNode(`${SACHEM}tautomerMode`),
  topn: dataFactory.namedNode(`${SACHEM}topn`),
  ignoreCharges: dataFactory.namedNode(`${SACHEM}ignoreCharges`),
  defaultChargeAsAny: dataFactory.namedNode(`${SACHEM}defaultChargeAsAny`),
  defaultChargeAsZero: dataFactory.namedNode(`${SACHEM}defaultChargeAsZero`),
  ignoreIsotopes: dataFactory.namedNode(`${SACHEM}ignoreIsotopes`),
  defaultIsotopeAsAny: dataFactory.namedNode(`${SACHEM}defaultIsotopeAsAny`),
  defaultIsotopeAsStandard: dataFactory.namedNode(`${SACHEM}defaultIsotopeAsStandard`),
  aromaticityFromQuery: dataFactory.namedNode(`${SACHEM}aromaticityFromQuery`),
  aromaticityDetect: dataFactory.namedNode(`${SACHEM}aromaticityDetect`),
  aromaticityDetectIfMissing: dataFactory.namedNode(`${SACHEM}aromaticityDetectIfMissing`),
  ignoreTautomers: dataFactory.namedNode(`${SACHEM}ignoreTautomers`),
  inchiTautomers: dataFactory.namedNode(`${SACHEM}inchiTautomers`),
  ignoreSpinMultiplicity: dataFactory.namedNode(`${SACHEM}ignoreSpinMultiplicity`),
  defaultSpinMultiplicityAsZero: dataFactory.namedNode(`${SACHEM}defaultSpinMultiplicityAsZero`),
  defaultSpinMultiplicityAsAny: dataFactory.namedNode(`${SACHEM}defaultSpinMultiplicityAsAny`),
  ignoreStereo: dataFactory.namedNode(`${SACHEM}ignoreStereo`),
  strictStereo: dataFactory.namedNode(`${SACHEM}strictStereo`),
  includeIntermediates: dataFactory.namedNode(`${SACHEM}includeIntermediates`),
  excludeIntermediates: dataFactory.namedNode(`${SACHEM}excludeIntermediates`),
};

const PUBCHEM = "http://rdf.ncbi.nlm.nih.gov/pubchem/vocabulary#";

const pubchem = {
  preferredIupacName: dataFactory.namedNode(`${PUBCHEM}preferred_iupac_name`),
};

const XSD = "http://www.w3.org/2001/XMLSchema#";

const xsd = {
  double: dataFactory.namedNode(`${XSD}double`),
  integer: dataFactory.namedNode(`${XSD}integer`),
};

const RDF = "http://www.w3.org/1999/02/22-rdf-syntax-ns#";

const rdf = {
  type: dataFactory.namedNode(`${RDF}type`),
};

const RDFS = "http://www.w3.org/2000/01/rdf-schema#";

const rdfs = {
  Class: dataFactory.namedNode(`${RDFS}Class`),
  label: dataFactory.namedNode(`${RDFS}label`),
  comment: dataFactory.namedNode(`${RDFS}comment`),
  subClassOf: dataFactory.namedNode(`${RDFS}subClassOf`),
};

const SCHEMA = "https://schema.org/";

const schema = {
  target: dataFactory.namedNode(`${SCHEMA}target`),
};

const SIO = "http://semanticscience.org/resource/";

const sio = {
  CHEMINF_000480: dataFactory.namedNode(`${SIO}CHEMINF_000480`),
  SIO_000671: dataFactory.namedNode(`${SIO}SIO_000671`),
  SIO_000300: dataFactory.namedNode(`${SIO}SIO_000300`),
};

const SH = "http://www.w3.org/ns/shacl#";

const sh = {
  select: dataFactory.namedNode(`${SH}select`),
  SPARQLExecutable: dataFactory.namedNode(`${SH}SPARQLExecutable`),
};

const ENDPOINT = "https://idsm.elixir-czech.cz/sachem/endpoint/";

const endpoint = {
  chebi: dataFactory.namedNode(`${ENDPOINT}chebi`),
  chembl: dataFactory.namedNode(`${ENDPOINT}chembl`),
  drugbank: dataFactory.namedNode(`${ENDPOINT}drugbank`),
  molmedb: dataFactory.namedNode(`${ENDPOINT}molmedb`),
  mona: dataFactory.namedNode(`${ENDPOINT}mona`),
  pdb: dataFactory.namedNode(`${ENDPOINT}pdb`),
  pubchem: dataFactory.namedNode(`${ENDPOINT}pubchem`),
  wikidata: dataFactory.namedNode(`${ENDPOINT}wikidata`),
};

export { sachem, pubchem, xsd, rdf, rdfs, sio, schema, sh, endpoint };
