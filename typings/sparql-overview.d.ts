/**
 * This is a frankensteined version of the typings for the overview module,
 * because the type declarations are omitted from the actual packages.
 */
declare module "@sib-swiss/sparql-overview" {
  // An endpoint the left panel offers, by its name, see SparqlOverviewOptions
  export type EndpointChoice = { name: string; url: string };
  // A set of named graphs to show, by its name: the graphs given by their IRIs, or by the beginnings of their IRIs
  // followed by "*", or all the graphs, also the default one, when none are given, without those given as exceptions
  export type GraphSet = { name: string; graphs?: string[]; except?: string[] };
  /** The class hierarchy and the options of grouping similar classes */
  export type SparqlOverviewOptions = {
    // SPARQL results with the variables class, superClass and optionally superClassLabel, one row for each direct
    // superclass of a class or of one of its superclasses
    hierarchy?: any[];
    // SPARQL results with the variables property and inverse, one row for each pair of inverse properties (in either
    // order) and for each symmetric property, its own inverse; a relation and its inverse are shown as one edge
    inverses?: any[];
    // SPARQL results with the variable property, one row for each deprecated predicate (owl:deprecated true), whose
    // relations and data properties are left out
    deprecated?: any[];
    // The share of their relations to other classes two classes of a graph need in common to be grouped, i.e. the
    // Jaccard index of their sets of relations (0.66 by default)
    groupSimilarity?: number;
    // How many levels above the classes of a group the superclass naming or forming it may be at most (5 by default)
    maxAncestorDistance?: number;
    // Whether a group consists of a superclass (or a class) and all the classes of a graph under it, none of them left
    // out (false by default: a group consists of similar classes and is named by the superclass most of them fall under)
    groupByAncestor?: boolean;
    // Whether classes of different graphs are grouped too, a group of several graphs taking the color of the graph of the
    // most triples of its classes (false by default: a group consists of classes of one graph)
    groupAcrossGraphs?: boolean;
    // Whether the classes are spread over the whole area of the network instead of keeping the round shape of the layout
    // (true by default)
    fillArea?: boolean;
    // Whether the classes (and groups) without relations shown to other ones are hidden (true by default)
    hideIsolatedClasses?: boolean;
    // Whether the relations to owl:Class and rdfs:Class, i.e. those whose objects are classes, are hidden (true by
    // default)
    hideEdgesToMetaclasses?: boolean;
    // The IRIs of the named graphs whose classes and relations are hidden at first, as if unchecked in the filter of
    // graphs, which shows them again (none by default)
    hiddenGraphs?: string[];
    // Whether the size of a node grows with the number of the instances of its classes (the void:entities of their class
    // partitions), a group by its class of the most instances, on a logarithmic scale (true by default; without
    // void:entities, the nodes keep their sizes)
    sizeByInstances?: boolean;
    // Sets of named graphs the filter of graphs offers to show at once, see GraphSet (none by default)
    graphSets?: GraphSet[];
    // The name of the set of graphs shown at first, in place of hiddenGraphs (none by default)
    graphSet?: string;
    // The endpoints the left panel offers to show instead of the one shown, besides one written in, and what is called
    // with the URL of the one chosen, as the page fetches the descriptions (none by default: no choice of the endpoint)
    endpointChoices?: EndpointChoice[];
    onEndpointChoice?: (url: string) => void;
  };
  export type SparqlResultBindings = {
    [key: string]: {
      value: string;
      type: string;
    };
  };
  /** How loadOverview() loads a description */
  export type LoadOverviewOptions = {
    // Aborts the loading, which then fails with the reason of the signal
    signal?: AbortSignal;
    // How long a query may take, its answer included, in milliseconds (a minute by default)
    timeout?: number;
    // Called with a message on what is being loaded, as the loading goes on
    onProgress?: (message: string) => void;
  };
  /** The description of an endpoint an overview shows, see loadOverview() */
  export type OverviewDescription = {
    // The results of voidQuery, the VoID description of the classes and their relations
    voidBindings: SparqlResultBindings[];
    // The prefixes the endpoint publishes (sh:prefix and sh:namespace), by their names
    prefixes: { [key: string]: string };
    // The options hierarchy, inverses and deprecated of the overview, see SparqlOverviewOptions
    hierarchy: SparqlResultBindings[];
    inverses: SparqlResultBindings[];
    deprecated: SparqlResultBindings[];
  };
  /**
   * Class to create a SPARQL network overview for a given endpoint classes and predicates
   * @example new SparqlOverview(document.getElementById('container'), ['https://sparql.uniprot.org/sparql/']);
   */
  export class SparqlOverview {
    public constructor(
      containerElement: HTMLElement,
      endpoints: { [key: string]: any[] },
      prefixes: { [key: string]: string },
      options: SparqlOverviewOptions,
    );
    // Take the overview down, so that the element can show another one: its renderer with the WebGL contexts, the
    // animations, the observer of the size of the network, the listeners outside its content, and the content
    destroy(): void;
  }
  /** Load the description of an endpoint an overview shows: its VoID description and prefixes, which it must give, and
   * the class hierarchy, the inverse and the deprecated properties of its classes and predicates, which it may lack (they
   * are then left empty, with a warning in the console), e.g.
   *
   *     const {voidBindings, prefixes, ...description} = await loadOverview(endpointUrl);
   *     new SparqlOverview(element, {[endpointUrl]: voidBindings}, prefixes, {...description, ...otherOptions});
   *
   * @param endpoint - The URL of the SPARQL endpoint
   * @param options - The signal aborting the loading, the timeout of the queries and the function told of the progress
   */
  export async function loadOverview(
    endpoint: string,
    options: LoadOverviewOptions = {},
  ): Promise<OverviewDescription>;
}
