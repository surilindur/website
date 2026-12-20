import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { NavLink } from "react-router";

const entries: {
  title: string;
  description: string;
  action: string;
  target: string;
  external?: boolean;
}[] = [
  {
    title: "Queryable chemical data",
    action: "Query with SPARQL",
    target: "/sparql",
    description:
      "We provide an indexing service that allows FAIR-style search in published chemical data. You can easily construct queries that contain chemical substructure and similarity search terms combined with protein or bioassay-related queries.",
  },
  {
    title: "Fingerprint-guided search",
    action: "Search compounds",
    target: "/sachem",
    description:
      "Sachem is a high-performance chemical cartridge for fingerprint-guided substructure and similarity search. Sachem GUI allows quick access to this functionality on our Sachem installation. Indexed databases include up-to-date versions of PubChem and ChEMBL.",
  },
  {
    title: "Data structure overview",
    action: "Inspect structure of data",
    target: "/overview",
    description:
      "Different databases and datasets are structured differently, and use varying vocabularies and schemas to describe their contents. The overview tool allows inspecting the dataset schemas.",
  },
  {
    title: "Documentation",
    action: "Read the documentation",
    target: import.meta.env.VITE_DOCS_URL,
    external: true,
    description:
      "Instructions on accessing the data within IDSM, as well as the mass spectrometry-specific extensions, are covered in the documentations. The publications describing the technical internals of IDSM are also listed there.",
  },
];

function ProjectOverview() {
  return (
    <>
      <section className="summary flex flex-col py-20 gap-8 mission">
        <h1 className="font-medium mx-auto text-white">
          Towards interoperability in small molecules
        </h1>
        <p className="text-center max-w-4/5 lg:max-w-200 mx-auto text-white">
          {import.meta.env.VITE_APP_DESCRIPTION}
        </p>
      </section>
      <section className="flex flex-row flex-wrap justify-center gap-4 pb-20">
        {entries.map((entry) => (
          <Card className="relative w-full md:w-2/5 xl:w-1/5 xl:max-w-100" key={entry.target}>
            <CardHeader>
              <CardTitle>{entry.title}</CardTitle>
              <CardDescription>{entry.description}</CardDescription>
            </CardHeader>
            <CardFooter className="mt-auto">
              <NavLink
                className="w-full"
                to={entry.target}
                rel={entry.external ? "external" : undefined}
                target={entry.external ? "_blank" : undefined}
              >
                <Button className="w-full">{entry.action}</Button>
              </NavLink>
            </CardFooter>
          </Card>
        ))}
      </section>
    </>
  );
}

export { ProjectOverview };
