import type { Algebra } from "@traqula/algebra-transformations-1-2";
import { algebraFactory, dataFactory } from "@/logic/helpers";
import { endpoint, pubchem, rdfs, sachem, sio, xsd } from "@/logic/vocabularies";

const compoundVariable = dataFactory.variable("compound");
const scoreVariable = dataFactory.variable("score");
const labelVariable = dataFactory.variable("label");
const iupacVariable = dataFactory.variable("iupac");
const componentVariable = dataFactory.variable("component");
const labelTempVariable = dataFactory.variable("label_temp");
const iupacTempVariable = dataFactory.variable("iupac_temp");

const chargeOptionValues = {
  [sachem.ignoreCharges.value]: "Ignore",
  [sachem.defaultChargeAsAny.value]: "Default any charge",
  [sachem.defaultChargeAsZero.value]: "Default zero charge",
};

const isotopeOptionValues = {
  [sachem.ignoreIsotopes.value]: "Ignore",
  [sachem.defaultIsotopeAsAny.value]: "Default any isotope",
  [sachem.defaultIsotopeAsStandard.value]: "Default standard isotope",
};

const aromaticityOptionValues = {
  [sachem.aromaticityFromQuery.value]: "From query",
  [sachem.aromaticityDetect.value]: "Recompute",
  [sachem.aromaticityDetectIfMissing.value]: "Compute if missing",
};

const tautomerOptionValues = {
  [sachem.ignoreTautomers.value]: "Ignore",
  [sachem.inchiTautomers.value]: "InCHI-generated",
};

const radicalOptionValues = {
  [sachem.ignoreSpinMultiplicity.value]: "Ignore",
  [sachem.defaultSpinMultiplicityAsZero.value]: "Default zero",
  [sachem.defaultSpinMultiplicityAsAny.value]: "Default any",
};

const stereoOptionValues = {
  [sachem.ignoreStereo.value]: "Ignore",
  [sachem.strictStereo.value]: "Strict",
};

const substructureModeValues = {
  [sachem.substructureSearch.value]: "Exact match not required",
  [sachem.exactSearch.value]: "Exact match required",
};

const intermediateOptionValues = {
  [sachem.excludeIntermediates.value]: "Exclude reaction intermediates",
  [sachem.includeIntermediates.value]: "Include reaction intermediates",
};

const searchTypeOptionValues = {
  similarity: "Similarity search",
  substructure: "Substructure search",
};

const datasetOptionValues = {
  [endpoint.chebi.value]: "ChEBI",
  [endpoint.chembl.value]: "ChEMBL",
  [endpoint.drugbank.value]: "DrugBank",
  [endpoint.molmedb.value]: "MolMeDB",
  [endpoint.mona.value]: "MoNA",
  [endpoint.pdb.value]: "PDBe-KG",
  [endpoint.pubchem.value]: "PubChem",
  [endpoint.wikidata.value]: "Wikidata",
};

const thresholdOptionValues = {
  min: 0.5,
  max: 1.0,
  step: 0.01,
};

const radiusOptionValues = {
  min: 1,
  max: 3,
  step: 1,
};

const datasetLinkMappings = new Map<RegExp, string>([
  [
    /^http:\/\/purl\.obolibrary\.org\/obo\/(?<db>CHEBI)_(?<id>[0-9]+)$/u,
    "https://www.ebi.ac.uk/chebi/CHEBI:$<id>",
  ],
  [
    /^http:\/\/rdf\.ebi\.ac\.uk\/resource\/(?<db>chembl)\/molecule\/CHEMBL(?<id>[0-9]+)$/u,
    "https://www.ebi.ac.uk/chembl/explore/compound/CHEMBL$<id>",
  ],
  [
    /^http:\/\/wifo5-04\.informatik\.uni-mannheim\.de\/(?<db>drugbank)\/resource\/drugs\/DB(?<id>[0-9]+)$/u,
    "https://go.drugbank.com/drugs/DB$<id>",
  ],
  [
    /^https:\/\/identifiers.org\/(?<db>molmedb)\/(?<id>MM[0-9]+)$/u,
    "https://molmedb.upol.cz/mol/$<id>",
  ],
  [
    /^https:\/\/idsm\.elixir-czech\.cz\/rdf\/(?<db>mona)\/(?<id>.+)_CMPD$/u,
    "https://mona.fiehnlab.ucdavis.edu/spectra/display/$<id>",
  ],
  [
    /^https:\/\/identifiers\.org\/(?<db>pdb)-ccd\/(?<id>.+)/u,
    "https://www.ebi.ac.uk/pdbe-srv/pdbechem/chemicalCompound/show/$<id>",
  ],
  [
    /^http:\/\/rdf\.ncbi\.nlm\.nih\.gov\/(?<db>pubchem)\/compound\/CID(?<id>[0-9]+)$/u,
    "https://pubchem.ncbi.nlm.nih.gov/compound/$<id>",
  ],
  [
    /^http:\/\/www\.(?<db>wikidata)\.org\/entity\/Q(?<id>[0-9]+)$/u,
    "https://www.wikidata.org/wiki/Q$<id>",
  ],
]);

type SearchParametersBase = {
  type: keyof typeof searchTypeOptionValues;
  datasets: (keyof typeof datasetOptionValues)[];
  molfile: string;
  aromaticity: keyof typeof aromaticityOptionValues;
  tautomer: keyof typeof tautomerOptionValues;
  intermediates: keyof typeof intermediateOptionValues;
};

type SearchParametersSimilarity = SearchParametersBase & {
  type: "similarity";
  threshold: number;
  radius: number;
};

type SearchParametersSubstructure = SearchParametersBase & {
  type: "substructure";
  mode: keyof typeof substructureModeValues;
  charge: keyof typeof chargeOptionValues;
  isotopes: keyof typeof isotopeOptionValues;
  stereo: keyof typeof stereoOptionValues;
  radicals: keyof typeof radicalOptionValues;
};

function generateCompoundDatasetLink(compound: string): string | undefined {
  for (const [exp, replacement] of datasetLinkMappings) {
    if (exp.test(compound)) {
      return compound.replace(exp, replacement);
    }
  }
}

function generateCompoundImageUrl(compound: string): string | undefined {
  for (const exp of datasetLinkMappings.keys()) {
    const match = exp.exec(compound);
    if (match && match.groups) {
      const db = match.groups.db.toLowerCase();
      const id = match.groups.id;
      return `https://idsm.elixir-czech.cz/chemweb/${db}/compound/svg?id=${id}`;
    }
  }
}

function generateSearchOperation(
  parameters: SearchParametersSimilarity | SearchParametersSubstructure,
  topn: number | undefined,
): Algebra.Operation {
  const resultNode = dataFactory.blankNode();
  const searchNode = dataFactory.blankNode();

  const resultPatterns: Algebra.Pattern[] = [
    algebraFactory.createPattern(resultNode, sachem.compound, compoundVariable),
    algebraFactory.createPattern(resultNode, sachem.score, scoreVariable),
  ];

  const searchPatterns: Algebra.Pattern[] = [
    algebraFactory.createPattern(searchNode, sachem.query, dataFactory.literal(parameters.molfile)),
    algebraFactory.createPattern(
      searchNode,
      sachem.aromaticityMode,
      dataFactory.namedNode(parameters.aromaticity),
    ),
    algebraFactory.createPattern(
      searchNode,
      sachem.tautomerMode,
      dataFactory.namedNode(parameters.tautomer),
    ),
  ];

  if (topn !== undefined) {
    searchPatterns.push(
      algebraFactory.createPattern(
        searchNode,
        sachem.topn,
        dataFactory.literal(topn.toString(10), xsd.integer),
      ),
    );
  }

  switch (parameters.type) {
    case "similarity":
      searchPatterns.push(
        algebraFactory.createPattern(resultNode, sachem.similaritySearch, searchNode),
        algebraFactory.createPattern(
          searchNode,
          sachem.similarityRadius,
          dataFactory.literal(parameters.radius.toString(10), xsd.integer),
        ),
        algebraFactory.createPattern(
          searchNode,
          sachem.cutoff,
          dataFactory.literal(parameters.threshold.toString(10), xsd.double),
        ),
      );
      break;
    case "substructure":
      searchPatterns.push(
        algebraFactory.createPattern(resultNode, sachem.scoredSubstructureSearch, searchNode),
        algebraFactory.createPattern(
          searchNode,
          sachem.searchMode,
          dataFactory.namedNode(parameters.mode),
        ),
        algebraFactory.createPattern(
          searchNode,
          sachem.chargeMode,
          dataFactory.namedNode(parameters.charge),
        ),
        algebraFactory.createPattern(
          searchNode,
          sachem.isotopeMode,
          dataFactory.namedNode(parameters.isotopes),
        ),
        algebraFactory.createPattern(
          searchNode,
          sachem.stereoMode,
          dataFactory.namedNode(parameters.stereo),
        ),
        algebraFactory.createPattern(
          searchNode,
          sachem.radicalMode,
          dataFactory.namedNode(parameters.radicals),
        ),
      );
      break;
  }

  return algebraFactory.createBgp([...resultPatterns, ...searchPatterns]);
}

function generateSearchQuery(
  parameters: SearchParametersSimilarity | SearchParametersSubstructure,
  offset: number | undefined,
  limit: number | undefined,
): Algebra.Operation {
  // Create the union of search operations over different services (datasets)
  const searchUnion = algebraFactory.createUnion(
    parameters.datasets.map((d) =>
      algebraFactory.createService(
        generateSearchOperation(
          parameters,
          limit !== undefined && offset !== undefined ? limit + offset : undefined,
        ),
        dataFactory.namedNode(d),
      ),
    ),
  );

  // When intermediates should be excluded, apply a filter over the union,
  // that strips all results with component compounds
  const searchUnionMaybeFiltered =
    parameters.intermediates === sachem.includeIntermediates.value
      ? searchUnion
      : algebraFactory.createFilter(
          searchUnion,
          algebraFactory.createExistenceExpression(
            true,
            algebraFactory.createPattern(compoundVariable, sio.CHEMINF_000480, componentVariable),
          ),
        );

  // Attach labels to the search results (directly or via hasIdentifier->hasValue hops)
  const labelJoin = algebraFactory.createLeftJoin(
    searchUnionMaybeFiltered,
    algebraFactory.createPath(
      compoundVariable,
      algebraFactory.createAlt([
        // This considers both direct labels and hasIdentifier->hasValue hops
        algebraFactory.createLink(rdfs.label),
        algebraFactory.createSeq([
          algebraFactory.createLink(sio.SIO_000671),
          algebraFactory.createLink(sio.SIO_000300),
        ]),
      ]),
      labelTempVariable,
    ),
  );

  // Attach the preferred IUPAC name to each compound
  const iupacJoin = algebraFactory.createLeftJoin(
    labelJoin,
    algebraFactory.createPattern(compoundVariable, pubchem.preferredIupacName, iupacTempVariable),
  );

  // Group the joined results per compound, sampling a single label and IUPAC name each
  const groupedOperation = algebraFactory.createGroup(
    iupacJoin,
    [compoundVariable, scoreVariable],
    [
      // TODO: Remove the string operators after new version of IDSM is released
      algebraFactory.createBoundAggregate(
        labelTempVariable,
        "sample",
        algebraFactory.createOperatorExpression("str", [
          algebraFactory.createTermExpression(labelTempVariable),
        ]),
        true,
      ),
      algebraFactory.createBoundAggregate(
        iupacTempVariable,
        "sample",
        algebraFactory.createOperatorExpression("str", [
          algebraFactory.createTermExpression(iupacTempVariable),
        ]),
        true,
      ),
    ],
  );

  // Rename the sampled temporary variables to their final names
  const labelExtend = algebraFactory.createExtend(
    groupedOperation,
    labelVariable,
    algebraFactory.createTermExpression(labelTempVariable),
  );
  const iupacExtend = algebraFactory.createExtend(
    labelExtend,
    iupacVariable,
    algebraFactory.createTermExpression(iupacTempVariable),
  );

  // Order the results by descending score
  const sortedJoinOperation = algebraFactory.createOrderBy(iupacExtend, [
    algebraFactory.createOperatorExpression("desc", [
      algebraFactory.createTermExpression(scoreVariable),
    ]),
  ]);

  const projection = algebraFactory.createProject(sortedJoinOperation, [
    compoundVariable,
    scoreVariable,
    labelVariable,
    iupacVariable,
  ]);

  const query =
    offset !== undefined && limit !== undefined
      ? algebraFactory.createSlice(projection, offset, limit)
      : projection;

  return query;
}

export {
  aromaticityOptionValues,
  chargeOptionValues,
  datasetOptionValues,
  substructureModeValues,
  intermediateOptionValues,
  isotopeOptionValues,
  searchTypeOptionValues,
  radicalOptionValues,
  stereoOptionValues,
  tautomerOptionValues,
  radiusOptionValues,
  thresholdOptionValues,
  generateSearchQuery,
  generateSearchOperation,
  generateCompoundDatasetLink,
  generateCompoundImageUrl,
  type SearchParametersSimilarity,
  type SearchParametersSubstructure,
};
