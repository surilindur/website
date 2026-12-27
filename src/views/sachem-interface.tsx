import { KetcherEditor } from "@/components/inputs/ketcher-editor";
import { useSearchParameter, useSearchParameterArray } from "@/hooks/use-search-parameter";
import { ErrorList } from "@/components/alerts/error-list";
import { SuccessAlert } from "@/components/alerts/success-alert";
import { useErrors } from "@/hooks/use-errors";
import { Button } from "@/components/ui/button";
import { IconCode, IconDownload, IconPlayerPlay } from "@tabler/icons-react";
import { ButtonGroup } from "@/components/ui/button-group";
import { SelectMultiple } from "@/components/inputs/select-multiple";
import { useEffect, useMemo, useState } from "react";
import { TemplateRenderer } from "@idsm-src/template-renderer";
import { dataFactory, serializeQuery, sparqlParser } from "@/logic/helpers";
import { sachem } from "@/logic/vocabularies";
import { SelectOne } from "@/components/inputs/select-one";
import { SelectToggle } from "@/components/inputs/select-toggle";
import { Spinner } from "@/components/ui/spinner";
import { SelectSlider } from "@/components/inputs/select-slider";
import { ResultCards } from "@/components/results/result-cards";
import { useSachemSearch } from "@/hooks/use-sachem-search";
import {
  aromaticityOptionValues,
  chargeOptionValues,
  datasetOptionValues,
  generateSearchQuery,
  intermediateOptionValues,
  isotopeOptionValues,
  radicalOptionValues,
  radiusOptionValues,
  searchTypeOptionValues,
  stereoOptionValues,
  substructureModeValues,
  tautomerOptionValues,
  thresholdOptionValues,
  type SearchParametersSimilarity,
  type SearchParametersSubstructure,
} from "@/logic/search";

function SachemInterface(props: { endpoint: string; pageSize: number }) {
  const [page, setPage] = useState<number>(0);

  const { addError, dismissError, errors } = useErrors();
  const { startSachemSearch, stopSachemSearch, busy, result } = useSachemSearch(addError);

  // Common search parameters
  const [type, setType] = useSearchParameter<"similarity" | "substructure">("type", "substructure");
  const [molfile, setMolfile] = useSearchParameter<string>("molfile", undefined);
  const [aromaticity, setAromaticity] =
    useSearchParameter<keyof typeof aromaticityOptionValues>("aromaticity");
  const [datasets, setDatasets] =
    useSearchParameterArray<keyof typeof datasetOptionValues>("datasets");
  const [tautomer, setTautomer] = useSearchParameter<keyof typeof tautomerOptionValues>("tautomer");
  const [intermediates, setIntermediates] =
    useSearchParameter<keyof typeof intermediateOptionValues>("intermediates");

  // Similarity search parameters
  const [threshold, setThreshold] = useSearchParameter<string>("threshold");
  const [radius, setRadius] = useSearchParameter<string>("radius");

  // Substructure search parameters
  const [radicals, setRadicals] = useSearchParameter<keyof typeof radicalOptionValues>("radicals");
  const [mode, setMode] = useSearchParameter<keyof typeof substructureModeValues>("mode");
  const [charge, setCharge] = useSearchParameter<keyof typeof chargeOptionValues>("charge");
  const [stereo, setStereo] = useSearchParameter<keyof typeof stereoOptionValues>("stereo");
  const [isotopes, setIsotopes] = useSearchParameter<keyof typeof isotopeOptionValues>("isotopes");

  const templateRenderer = useMemo(
    () =>
      new TemplateRenderer({
        endpointFetcherOptions: {
          directPost: true,
          method: "POST",
          dataFactory,
          sparqlQueryParser: sparqlParser,
        },
      }),
    [],
  );

  useEffect(() => {
    setAromaticity(aromaticity || sachem.aromaticityDetectIfMissing.value);
    setTautomer(tautomer || sachem.ignoreTautomers.value);
    setDatasets(
      datasets.length > 0 ? datasets : ["https://idsm.elixir-czech.cz/sachem/endpoint/chembl"],
    );
    setIntermediates(intermediates || sachem.excludeIntermediates.value);
    switch (type) {
      case "substructure":
        // Clear similarity options
        setThreshold(undefined);
        setRadius(undefined);
        // Assign default substructure options
        setRadicals(radicals || sachem.ignoreSpinMultiplicity.value);
        setMode(mode || sachem.substructureSearch.value);
        setCharge(charge || sachem.defaultChargeAsAny.value);
        setStereo(stereo || sachem.ignoreStereo.value);
        setIsotopes(isotopes || sachem.ignoreIsotopes.value);
        break;
      case "similarity":
        // Clear substructure options
        setRadicals(undefined);
        setMode(undefined);
        setCharge(undefined);
        setStereo(undefined);
        setIsotopes(undefined);
        // Assign default similarity options
        setThreshold(threshold || "0.8");
        setRadius(radius || radiusOptionValues.min.toString(10));
        break;
    }
  }, [type]);

  const prepareSearchParameters = ():
    | SearchParametersSimilarity
    | SearchParametersSubstructure => ({
    datasets,
    aromaticity: aromaticity!,
    tautomer: tautomer!,
    intermediates: intermediates!,
    molfile: molfile!,
    ...(type === "substructure"
      ? {
          type: "substructure",
          charge: charge!,
          isotopes: isotopes!,
          mode: mode!,
          radicals: radicals!,
          stereo: stereo!,
        }
      : {
          type: "similarity",
          radius: Number.parseInt(radius!),
          threshold: Number.parseFloat(threshold!),
        }),
  });

  const executeQuery = (usePage: number) => {
    setPage(usePage);
    const offset = props.pageSize * usePage;
    const limit = props.pageSize;
    const params = prepareSearchParameters();
    startSachemSearch(props.endpoint, params, offset, limit);
  };

  const handleExecute = () => {
    executeQuery(0);
  };

  const handleStop = () => {
    stopSachemSearch();
  };

  // Serialises the current parameters into a full /sparql URL with endpoint and query.
  const generateQueryUrl = (): URL => {
    const params = prepareSearchParameters();
    const op = generateSearchQuery(params, undefined, undefined);
    const query = serializeQuery(op);
    const url = new URL("/sparql", window.location.href);
    url.searchParams.set("endpoint", props.endpoint);
    url.searchParams.set("query", query);
    return url;
  };

  const handleShowQuery = () => {
    open(generateQueryUrl(), "_blank");
    // A new tab gives no in-page feedback; announce it so the action is not silent.
    setNotice("The query was opened in a new tab.");
  };

  const handleDownloadResults = () => {
    // Content negotiation: requesting the query URL with a TSV accept header yields
    // raw tab-separated results, downloaded via an object URL without leaving the page.
    fetch(generateQueryUrl(), { headers: { accept: "text/tab-separated-values" } })
      .then(async (response) => {
        const text = await response.text();
        if (!response.ok) {
          throw new Error(
            `Downloading results from ${props.endpoint} failed with HTTP ${response.status}`,
          );
        }
        const url = URL.createObjectURL(new Blob([text], { type: "text/tab-separated-values" }));
        const link = document.createElement("a");
        link.href = url;
        link.download = "results.tsv";
        link.click();
        URL.revokeObjectURL(url);
        setNotice("The results were downloaded.");
      })
      .catch(addError);
  };

  // Confirms silent success actions (new tab, download) without stealing focus.
  const [notice, setNotice] = useState<string | undefined>(undefined);

  const handleSetPage = (newPage: number) => {
    executeQuery(newPage);
  };

  return (
    <div className="flex flex-col gap-2 py-4">
      <div className="flex flex-col xl:flex-row gap-8">
        <div className="flex flex-row grow aspect-video">
          <KetcherEditor
            disabled={busy}
            molfile={molfile}
            onChange={setMolfile}
            onError={addError}
          />
        </div>
        <div className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 mb-auto xl:w-1/3">
          <SelectToggle
            label="Type"
            items={searchTypeOptionValues}
            onChange={setType}
            disabled={busy}
            value={type}
          />
          <SelectMultiple
            label="Datasets"
            disabled={busy}
            items={datasetOptionValues}
            value={datasets}
            onChange={setDatasets}
          />
          <SelectOne
            label="Aromaticity"
            disabled={busy}
            onChange={setAromaticity}
            value={aromaticity}
            items={aromaticityOptionValues}
          />
          <SelectOne
            label="Tautomerism"
            disabled={busy}
            onChange={setTautomer}
            value={tautomer}
            items={tautomerOptionValues}
          />
          <SelectOne
            label="Intermediates"
            disabled={busy}
            onChange={setIntermediates}
            value={intermediates}
            items={intermediateOptionValues}
          />
          {type === "similarity" ? (
            <>
              <SelectSlider
                label="Radius"
                disabled={busy}
                max={radiusOptionValues.max}
                min={radiusOptionValues.min}
                step={radiusOptionValues.step}
                onChange={(v) => setRadius(v.toString(10))}
                value={Number.parseFloat(radius as string)}
              />
              <SelectSlider
                label="Threshold"
                disabled={busy}
                max={thresholdOptionValues.max}
                min={thresholdOptionValues.min}
                step={thresholdOptionValues.step}
                onChange={(v) => setThreshold(v.toString(10))}
                value={Number.parseFloat(threshold as string)}
              />
            </>
          ) : (
            <>
              <SelectOne
                label="Mode"
                disabled={busy}
                onChange={setMode}
                value={mode}
                items={substructureModeValues}
              />
              <SelectOne
                label="Charge"
                disabled={busy}
                onChange={setCharge}
                value={charge}
                items={chargeOptionValues}
              />
              <SelectOne
                label="Stereo"
                disabled={busy}
                onChange={setStereo}
                value={stereo}
                items={stereoOptionValues}
              />
              <SelectOne
                label="Isotopes"
                disabled={busy}
                onChange={setIsotopes}
                value={isotopes}
                items={isotopeOptionValues}
              />
              <SelectOne
                label="Radicals"
                disabled={busy}
                onChange={setRadicals}
                value={radicals}
                items={radicalOptionValues}
              />
            </>
          )}
          <ButtonGroup className="col-start-2 col-end-3 w-full flex flex-row">
            <Button
              aria-label="Show query"
              variant="outline"
              disabled={!molfile || datasets.length === 0 || busy}
              onClick={handleShowQuery}
            >
              <IconCode aria-hidden="true" />
            </Button>
            <Button
              aria-label="Download results"
              variant="outline"
              disabled={!molfile || datasets.length === 0 || busy}
              onClick={handleDownloadResults}
            >
              <IconDownload aria-hidden="true" />
            </Button>
            <Button
              variant={busy ? "destructive" : "default"}
              className="grow"
              disabled={(!busy && !molfile) || datasets.length === 0}
              onClick={busy ? handleStop : handleExecute}
            >
              {busy ? (
                <>
                  <Spinner />
                  Stop
                </>
              ) : (
                <>
                  <IconPlayerPlay aria-hidden="true" />
                  Search
                </>
              )}
            </Button>
          </ButtonGroup>
        </div>
      </div>
      {notice ? <SuccessAlert message={notice} onDismiss={() => setNotice(undefined)} /> : null}
      <ErrorList errors={errors} onDismiss={dismissError} />
      {result && result.type === "bindings" ? (
        <ResultCards
          page={page}
          pageSize={props.pageSize}
          renderer={templateRenderer}
          result={result}
          setPage={handleSetPage}
          onError={addError}
        />
      ) : (
        <></>
      )}
    </div>
  );
}

export { SachemInterface };
