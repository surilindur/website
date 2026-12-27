import { NavLink } from "react-router";
import { IconBrandGithubFilled, IconCircleHalf2, IconMoon, IconSun } from "@tabler/icons-react";
import {
  NavigationMenu,
  NavigationMenuContent,
  NavigationMenuItem,
  NavigationMenuLink,
  NavigationMenuList,
  NavigationMenuTrigger,
} from "@/components/ui/navigation-menu";
import { IDSMLogo } from "@/components/logos/idsm-logo";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/components/theme-provider";

const NAV_LINKS = [
  { to: "/overview", label: "Overview" },
  { to: "/sparql", label: "Query" },
  { to: "/sachem", label: "Search" },
  { to: "/inspect", label: "Properties" },
  { to: import.meta.env.VITE_DOCS_URL, label: "Docs", external: true },
] as const;

/** Attributes marking a nav link as opening an external page in a new tab. */
function externalAttrs(link: (typeof NAV_LINKS)[number]): Record<string, string> | undefined {
  return "external" in link ? { target: "_blank", rel: "external" } : undefined;
}

function Header() {
  const theme = useTheme();

  // The themes will cycle through: system -> light -> dark -> system
  const nextTheme: typeof theme.theme =
    theme.theme === "dark" ? "light" : theme.theme === "light" ? "system" : "dark";

  return (
    <header className="flex flex-row py-3 border-b items-center">
      {/* Skip link: visually hidden until focused, jumps past the navigation to Main. */}
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-50">
        Skip to content
      </a>
      <NavLink to="/" className="mr-auto my-auto" aria-label="Frontpage">
        <IDSMLogo />
      </NavLink>
      <nav className="flex flex-row justify-center md:hidden gap-2">
        <NavigationMenu>
          <NavigationMenuList>
            <NavigationMenuItem>
              <NavigationMenuTrigger>Services</NavigationMenuTrigger>
              <NavigationMenuContent>
                <NavigationMenuLink>
                  {NAV_LINKS.map((link) => (
                    <NavLink key={link.label} to={link.to} {...externalAttrs(link)}>
                      {link.label}
                    </NavLink>
                  ))}
                </NavigationMenuLink>
              </NavigationMenuContent>
            </NavigationMenuItem>
          </NavigationMenuList>
        </NavigationMenu>
      </nav>
      <nav className="flex-row justify-center hidden md:flex gap-2">
        {NAV_LINKS.map((link) => (
          <NavLink key={link.label} to={link.to} {...externalAttrs(link)}>
            <Button variant="link">{link.label}</Button>
          </NavLink>
        ))}
      </nav>
      <Button
        variant="link"
        className="px-4"
        aria-label={`Switch from ${theme.theme} to ${nextTheme} theme`}
        onClick={() => {
          theme.setTheme(nextTheme);
        }}
      >
        {theme.theme === "dark" ? (
          <IconMoon aria-hidden="true" />
        ) : theme.theme === "light" ? (
          <IconSun aria-hidden="true" />
        ) : (
          <IconCircleHalf2 aria-hidden="true" />
        )}
      </Button>
      <a
        href={import.meta.env.VITE_GITHUB_URL}
        rel="external"
        target="_blank"
        className="px-4"
        aria-label="GitHub repository (opens in a new tab)"
      >
        <IconBrandGithubFilled aria-hidden="true" className="h-4" />
      </a>
    </header>
  );
}

export { Header };
