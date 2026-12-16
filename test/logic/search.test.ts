import { describe, expect, it } from "vitest";
import { serializeQuery } from "@/logic/helpers";
import type { SearchParametersSimilarity, SearchParametersSubstructure } from "@/logic/search";
import {
  aromaticityOptionValues,
  chargeOptionValues,
  datasetOptionValues,
  generateCompoundDatasetLink,
  generateCompoundImageUrl,
  generateSearchOperation,
  generateSearchQuery,
  intermediateOptionValues,
  isotopeOptionValues,
  radiusOptionValues,
  radicalOptionValues,
  searchTypeOptionValues,
  stereoOptionValues,
  substructureModeValues,
  tautomerOptionValues,
  thresholdOptionValues,
} from "@/logic/search";
import { endpoint, pubchem, rdfs, sachem, sio, xsd } from "@/logic/vocabularies";

describe("search", () => {
  const similarityParameters: SearchParametersSimilarity = {
    type: "similarity",
    datasets: [endpoint.pubchem.value],
    molfile: "molfile-content",
    aromaticity: sachem.aromaticityFromQuery.value,
    tautomer: sachem.inchiTautomers.value,
    intermediates: sachem.includeIntermediates.value,
    threshold: 0.8,
    radius: 2,
  };

  const substructureParameters: SearchParametersSubstructure = {
    type: "substructure",
    datasets: [endpoint.pubchem.value],
    molfile: "molfile-content",
    aromaticity: sachem.aromaticityDetect.value,
    tautomer: sachem.ignoreTautomers.value,
    intermediates: sachem.includeIntermediates.value,
    mode: sachem.exactSearch.value,
    charge: sachem.defaultChargeAsAny.value,
    isotopes: sachem.defaultIsotopeAsStandard.value,
    stereo: sachem.strictStereo.value,
    radicals: sachem.defaultSpinMultiplicityAsZero.value,
  };

  describe("option values", () => {
    it("maps search types to their display labels", () => {
      expect(searchTypeOptionValues).toEqual({
        similarity: "Similarity search",
        substructure: "Substructure search",
      });
    });

    it("exposes the threshold and radius input ranges", () => {
      expect(thresholdOptionValues).toEqual({ min: 0.5, max: 1.0, step: 0.01 });
      expect(radiusOptionValues).toEqual({ min: 1, max: 3, step: 1 });
    });

    it("maps charge options to their display labels", () => {
      expect(chargeOptionValues).toEqual({
        [sachem.ignoreCharges.value]: "Ignore",
        [sachem.defaultChargeAsAny.value]: "Default any charge",
        [sachem.defaultChargeAsZero.value]: "Default zero charge",
      });
    });

    it("maps isotope options to their display labels", () => {
      expect(isotopeOptionValues).toEqual({
        [sachem.ignoreIsotopes.value]: "Ignore",
        [sachem.defaultIsotopeAsAny.value]: "Default any isotope",
        [sachem.defaultIsotopeAsStandard.value]: "Default standard isotope",
      });
    });

    it("maps aromaticity options to their display labels", () => {
      expect(aromaticityOptionValues).toEqual({
        [sachem.aromaticityFromQuery.value]: "From query",
        [sachem.aromaticityDetect.value]: "Recompute",
        [sachem.aromaticityDetectIfMissing.value]: "Compute if missing",
      });
    });

    it("maps tautomer options to their display labels", () => {
      expect(tautomerOptionValues).toEqual({
        [sachem.ignoreTautomers.value]: "Ignore",
        [sachem.inchiTautomers.value]: "InCHI-generated",
      });
    });

    it("maps radical options to their display labels", () => {
      expect(radicalOptionValues).toEqual({
        [sachem.ignoreSpinMultiplicity.value]: "Ignore",
        [sachem.defaultSpinMultiplicityAsZero.value]: "Default zero",
        [sachem.defaultSpinMultiplicityAsAny.value]: "Default any",
      });
    });

    it("maps stereo options to their display labels", () => {
      expect(stereoOptionValues).toEqual({
        [sachem.ignoreStereo.value]: "Ignore",
        [sachem.strictStereo.value]: "Strict",
      });
    });

    it("maps substructure mode options to their display labels", () => {
      expect(substructureModeValues).toEqual({
        [sachem.substructureSearch.value]: "Exact match not required",
        [sachem.exactSearch.value]: "Exact match required",
      });
    });

    it("maps intermediate options to their display labels", () => {
      expect(intermediateOptionValues).toEqual({
        [sachem.excludeIntermediates.value]: "Exclude reaction intermediates",
        [sachem.includeIntermediates.value]: "Include reaction intermediates",
      });
    });

    it("maps each dataset to its endpoint IRI and display label", () => {
      expect(Object.keys(datasetOptionValues)).toEqual(
        Object.values(endpoint).map((entry) => entry.value),
      );
      expect(Object.values(datasetOptionValues)).toEqual([
        "ChEBI",
        "ChEMBL",
        "DrugBank",
        "MolMeDB",
        "MoNA",
        "PDBe-KG",
        "PubChem",
        "Wikidata",
      ]);
    });
  });

  describe("generateCompoundDatasetLink", () => {
    it.each([
      ["http://purl.obolibrary.org/obo/CHEBI_123", "https://www.ebi.ac.uk/chebi/CHEBI:123"],
      [
        "http://rdf.ebi.ac.uk/resource/chembl/molecule/CHEMBL456",
        "https://www.ebi.ac.uk/chembl/explore/compound/CHEMBL456",
      ],
      [
        "http://wifo5-04.informatik.uni-mannheim.de/drugbank/resource/drugs/DB789",
        "https://go.drugbank.com/drugs/DB789",
      ],
      ["https://identifiers.org/molmedb/MM123", "https://molmedb.upol.cz/mol/MM123"],
      [
        "https://idsm.elixir-czech.cz/rdf/mona/PUBCHEMCMPD000000_CMPD",
        "https://mona.fiehnlab.ucdavis.edu/spectra/display/PUBCHEMCMPD000000",
      ],
      [
        "https://identifiers.org/pdb-ccd/H2O",
        "https://www.ebi.ac.uk/pdbe-srv/pdbechem/chemicalCompound/show/H2O",
      ],
      [
        "http://rdf.ncbi.nlm.nih.gov/pubchem/compound/CID12345",
        "https://pubchem.ncbi.nlm.nih.gov/compound/12345",
      ],
      ["http://www.wikidata.org/entity/Q42", "https://www.wikidata.org/wiki/Q42"],
    ])("maps %s to a dataset link", (input, expected) => {
      expect(generateCompoundDatasetLink(input)).toBe(expected);
    });

    it("returns undefined for unmatched compound IRIs", () => {
      expect(generateCompoundDatasetLink("https://example.org/compound")).toBeUndefined();
    });
  });

  describe("generateCompoundImageUrl", () => {
    it.each([
      [
        "http://purl.obolibrary.org/obo/CHEBI_123",
        "https://idsm.elixir-czech.cz/chemweb/chebi/compound/svg?id=123",
      ],
      [
        "https://identifiers.org/molmedb/MM123",
        "https://idsm.elixir-czech.cz/chemweb/molmedb/compound/svg?id=MM123",
      ],
      [
        "http://rdf.ncbi.nlm.nih.gov/pubchem/compound/CID12345",
        "https://idsm.elixir-czech.cz/chemweb/pubchem/compound/svg?id=12345",
      ],
    ])("builds the chemweb image url for %s", (input, expected) => {
      expect(generateCompoundImageUrl(input)).toBe(expected);
    });

    it("returns undefined for unmatched compound IRIs", () => {
      expect(generateCompoundImageUrl("https://example.org/compound")).toBeUndefined();
    });
  });

  describe("generateSearchOperation", () => {
    it("serializes a similarity search operation including topn", () => {
      const serialized = serializeQuery(generateSearchOperation(similarityParameters, 10));

      expect(serialized).toContain('"molfile-content"');
      expect(serialized).toContain(sachem.compound.value);
      expect(serialized).toContain(sachem.score.value);
      expect(serialized).toContain(sachem.query.value);
      expect(serialized).toContain(similarityParameters.aromaticity);
      expect(serialized).toContain(similarityParameters.tautomer);
      expect(serialized).toContain(sachem.similaritySearch.value);
      expect(serialized).not.toContain(sachem.scoredSubstructureSearch.value);
      expect(serialized).toContain(`"2"^^<${xsd.integer.value}>`);
      expect(serialized).toContain(`"0.8"^^<${xsd.double.value}>`);
      expect(serialized).toContain(`"10"^^<${xsd.integer.value}>`);
    });

    it("omits the topn pattern when no topn is given", () => {
      const serialized = serializeQuery(generateSearchOperation(similarityParameters, undefined));

      expect(serialized).not.toContain(sachem.topn.value);
    });

    it("serializes a substructure search operation", () => {
      const serialized = serializeQuery(generateSearchOperation(substructureParameters, 5));

      expect(serialized).toContain('"molfile-content"');
      expect(serialized).toContain(sachem.compound.value);
      expect(serialized).toContain(sachem.score.value);
      expect(serialized).toContain(sachem.query.value);
      expect(serialized).toContain(substructureParameters.aromaticity);
      expect(serialized).toContain(substructureParameters.tautomer);
      expect(serialized).toContain(substructureParameters.mode);
      expect(serialized).toContain(substructureParameters.charge);
      expect(serialized).toContain(substructureParameters.isotopes);
      expect(serialized).toContain(substructureParameters.stereo);
      expect(serialized).toContain(substructureParameters.radicals);
      expect(serialized).toContain(sachem.scoredSubstructureSearch.value);
      expect(serialized).not.toContain(sachem.similaritySearch.value);
      expect(serialized).not.toContain(`"0.8"^^<${xsd.double.value}>`);
      expect(serialized).toContain(`"5"^^<${xsd.integer.value}>`);
    });
  });

  describe("generateSearchQuery", () => {
    it("unions a service call per dataset and projects the result variables", () => {
      const parameters: SearchParametersSimilarity = {
        ...similarityParameters,
        datasets: [endpoint.pubchem.value, endpoint.chebi.value],
      };
      const serialized = serializeQuery(generateSearchQuery(parameters, undefined, undefined));

      expect(serialized).toContain(endpoint.pubchem.value);
      expect(serialized).toContain(endpoint.chebi.value);
      // includeIntermediates → no component filter
      expect(serialized).not.toContain(sio.CHEMINF_000480.value);
      // without offset/limit there is no slice and no topn in the service ops
      expect(serialized).not.toMatch(/LIMIT\b/);
      expect(serialized).not.toMatch(/OFFSET\b/);
      expect(serialized).not.toContain(sachem.topn.value);
      expect(serialized).toContain("?score");
      expect(serialized).toContain("?compound");
      expect(serialized).toContain(rdfs.label.value);
      expect(serialized).toContain(sio.SIO_000671.value);
      expect(serialized).toContain(sio.SIO_000300.value);
      expect(serialized).toContain(pubchem.preferredIupacName.value);
    });

    it("filters out component compounds when intermediates are excluded", () => {
      const parameters: SearchParametersSimilarity = {
        ...similarityParameters,
        intermediates: sachem.excludeIntermediates.value,
      };
      const serialized = serializeQuery(generateSearchQuery(parameters, undefined, undefined));

      expect(serialized).toContain(sio.CHEMINF_000480.value);
    });

    it("applies topn, offset and limit when both are given", () => {
      const serialized = serializeQuery(generateSearchQuery(similarityParameters, 2, 5));

      expect(serialized).toMatch(/LIMIT\s+5/);
      expect(serialized).toMatch(/OFFSET\s+2/);
      // topn is set to limit + offset inside the service operations
      expect(serialized).toContain(`"7"^^<${xsd.integer.value}>`);
    });
  });
});
