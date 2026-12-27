import { ELIXIRCZLogo } from "@/components/logos/elixircz-logo";
import { IOCBLogo } from "@/components/logos/iocb-logo";
import { TACRLogo } from "@/components/logos/tacr-logo";
import { Button } from "@/components/ui/button";

const links: { target: string; title: string }[] = [
  {
    target: "https://www.uochb.cz/en",
    title: "IOCB Prague",
  },
  {
    target: "https://bioinformatics.group.uochb.cz/en",
    title: "IOCB Bioinformatics",
  },
  {
    target: "https://www.elixir-czech.cz/",
    title: "ELIXIR Czech Republic",
  },
  {
    target: "https://www.e-infra.cz/en",
    title: "e-INFRA CZ",
  },
  {
    target: `${import.meta.env.VITE_DOCS_URL}privacy`,
    title: "Data privacy",
  },
  {
    target: `${import.meta.env.VITE_DOCS_URL}contacts`,
    title: "Contact information",
  },
];

function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="py-8 border-t flex flex-row gap-2">
      <div className="flex flex-col gap-8 grow justify-between">
        <div className="flex flex-row items-center justify-start gap-8">
          <a
            href="https://www.uochb.cz/en"
            rel="external"
            target="_blank"
            aria-label="IOCB Prague (opens in a new tab)"
          >
            <IOCBLogo />
          </a>
          <a
            href="https://tacr.gov.cz/en/"
            rel="external"
            target="_blank"
            aria-label="TAČR (opens in a new tab)"
          >
            <TACRLogo />
          </a>
          <a
            href="https://www.elixir-czech.cz/"
            rel="external"
            target="_blank"
            aria-label="ELIXIR Czech Republic (opens in a new tab)"
          >
            <ELIXIRCZLogo />
          </a>
        </div>
        <p className="text-sm text-muted-foreground">© 2018 - {currentYear} IOCB Prague</p>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 justify-between gap-x-2">
        {links.map((l) => (
          <a key={l.title} href={l.target} rel="external" target="_blank">
            <Button variant="link" className="text-sm text-muted-foreground justify-start px-0">
              {l.title}
            </Button>
          </a>
        ))}
      </div>
    </footer>
  );
}

export { Footer };
