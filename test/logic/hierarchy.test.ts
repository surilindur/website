import { describe, expect, it } from "vitest";
import { renderHierarchy, resolveFocusLabel, type Datum } from "@/logic/hierarchy";

describe("hierarchy", () => {
  const uri = (name: string) => `http://example.org/${name}`;

  function node(name: string, label: string, relation: string, parentId?: string): Datum {
    return { id: uri(name), label, relation, parentId };
  }

  type PlacedNode = {
    id: string;
    x: number;
    y: number;
  };

  /** Reads the placement of every rendered node back from its transform attribute. */
  function positions(svg: SVGSVGElement): PlacedNode[] {
    return [...svg.querySelectorAll("a")].map((anchor) => {
      const [x, y] = anchor
        .getAttribute("transform")!
        .match(/translate\(([-\d.]+),([-\d.]+)\)/)!
        .slice(1)
        .map(Number);
      return { id: anchor.querySelector("title")!.textContent, x, y };
    });
  }

  /** The rendered relation labels, i.e. the text attached to a link rather than a node. */
  function relations(svg: SVGSVGElement): string[] {
    return [...svg.querySelectorAll("g > g > text")].map((text) => text.textContent);
  }

  describe("renderHierarchy", () => {
    it("renders a single class that is neither a supertype nor a subtype", () => {
      const only = node("focus", "Focus", "self");
      const svg = renderHierarchy({ parents: [only], children: [only] }, 600);

      expect(svg.tagName.toLowerCase()).toBe("svg");
      // The diagram is exposed as a named image: role="img" with an accessible
      // name summarising the hierarchy, so screen readers announce a description.
      expect(svg.getAttribute("role")).toBe("img");
      const description = svg.querySelector("desc")!;
      expect(description.textContent).toBe(
        "Class hierarchy for Focus, with 0 supertypes and 0 subtypes.",
      );
      expect(svg.getAttribute("aria-labelledby")).toBe(description.id);
      // Each node anchor is labelled with its visible label rather than the bare URI.
      for (const anchor of svg.querySelectorAll("a")) {
        expect(anchor.getAttribute("aria-label")).toBe("Focus");
      }
      expect(svg.getAttribute("width")).toBe("600");
      // Without any edges neither tree has anything to connect, so no links are drawn
      expect(svg.querySelectorAll("path")).toHaveLength(0);
      expect(relations(svg)).toEqual([]);

      // The focus node is the root of both trees and therefore rendered twice
      const placed = positions(svg);
      expect(placed).toHaveLength(2);
      for (const anchor of svg.querySelectorAll("a")) {
        expect(anchor.getAttribute("target")).toBe("_blank");
        expect(anchor.querySelector("circle")!.getAttribute("r")).toBe("4");
        // The root is centred on the vertical axis, so nothing shifts it sideways
        expect(placed.filter((p) => p.x === 300)).toHaveLength(2);
      }

      const texts = [...svg.querySelectorAll("a > text")];
      expect(texts).toHaveLength(1);
      expect(texts[0].textContent).toBe("Focus");
      // A root label sits below the circle, centred and emphasised as a root
      expect(texts[0].getAttribute("x")).toBe("0");
      expect(texts[0].getAttribute("y")).toBe("25");
      expect(texts[0].getAttribute("text-anchor")).toBe("middle");
      expect(texts[0].getAttribute("font-weight")).toBe("var(--font-weight-semibold)");
    });

    it("renders supertypes to the right of the focus node and subtypes to the left", () => {
      const svg = renderHierarchy(
        {
          parents: [
            node("focus", "Focus", "self"),
            node("parent", "Parent", "superclass", uri("focus")),
          ],
          children: [
            node("focus", "Focus", "self"),
            node("child", "Child", "subclass", uri("focus")),
          ],
        },
        800,
      );

      const [x0, , width, height] = svg.getAttribute("viewBox")!.split(",").map(Number);
      expect(width).toBe(800);
      expect(height).toBeGreaterThan(0);
      expect(svg.getAttribute("height")).toBe(String(height));
      // The padding added to centre the drawing keeps every node inside the viewBox
      expect(x0).toBeLessThan(300);

      const placed = positions(svg);
      expect(placed.map((p) => p.id).sort()).toEqual(
        [uri("focus"), uri("focus"), uri("parent"), uri("child")].sort(),
      );
      const centre = width / 2;

      const parentX = placed.find((p) => p.id === uri("parent"))!;
      const childX = placed.find((p) => p.id === uri("child"))!;
      expect(parentX.x).toBeGreaterThan(centre);
      expect(childX.x).toBeLessThan(centre);
      for (const root of placed.filter((p) => p.id === uri("focus"))) {
        expect(root.x).toBeCloseTo(centre, 6);
      }

      // Each edge is drawn once and labelled with the relation it stands for
      expect(svg.querySelectorAll("path")).toHaveLength(2);
      expect(relations(svg).sort()).toEqual(["subclass", "superclass"]);
    });

    it("renders a chain of supertypes, labelling each one beside its circle", () => {
      const svg = renderHierarchy(
        {
          parents: [
            node("focus", "Focus", "self"),
            node("p1", "P1", "superclass", uri("focus")),
            node("p2", "P2", "superclass", uri("p1")),
          ],
          children: [node("focus", "Focus", "self")],
        },
        700,
      );

      const placed = positions(svg);
      expect(placed).toHaveLength(4);
      // Each supertype is placed one step further to the right of its predecessor
      const centre = svg.getAttribute("viewBox")!.split(",").map(Number)[2] / 2;
      const first = placed.find((p) => p.id === uri("p1"))!;
      const second = placed.find((p) => p.id === uri("p2"))!;
      expect(centre).toBeLessThan(first.x);
      expect(first.x).toBeLessThan(second.x);

      // A supertype with its own supertypes is labelled to the left, a leaf to the right
      const byTitle = (name: string) =>
        [...svg.querySelectorAll("a")].find(
          (anchor) => anchor.querySelector("title")!.textContent === uri(name),
        );
      for (const [name, x, anchor] of [
        ["p1", "-6", "end"],
        ["p2", "6", "start"],
      ] as const) {
        const text = byTitle(name)!.querySelector("text")!;
        expect(text.getAttribute("x")).toBe(x);
        expect(text.getAttribute("y")).toBe("0");
        expect(text.getAttribute("text-anchor")).toBe(anchor);
        expect(text.getAttribute("font-weight")).toBe("var(--font-weight-medium)");
      }

      // Every supertype edge is drawn and labelled with its relation
      expect(svg.querySelectorAll("path")).toHaveLength(2);
      expect(relations(svg)).toEqual(["superclass", "superclass"]);
    });

    it("renders several supertypes of one class side by side", () => {
      const svg = renderHierarchy(
        {
          parents: [
            node("focus", "Focus", "self"),
            node("p1", "P1", "superclass", uri("focus")),
            node("p2", "P2", "superclass", uri("focus")),
            node("p3", "P3", "superclass", uri("p2")),
          ],
          children: [node("focus", "Focus", "self")],
        },
        750,
      );

      const centre = svg.getAttribute("viewBox")!.split(",").map(Number)[2] / 2;
      const placed = positions(svg);
      // The focus node is the root of both trees and therefore rendered twice.
      // It has two direct supertypes, so the parent tree is reordered by branching,
      // while the child list holds a single leaf whose sort order stays unchanged.
      expect(placed.map((p) => p.id).sort()).toEqual(
        [uri("focus"), uri("focus"), uri("p1"), uri("p2"), uri("p3")].sort(),
      );

      const first = placed.find((p) => p.id === uri("p1"))!;
      const second = placed.find((p) => p.id === uri("p2"))!;
      // Both are direct supertypes, so they share a depth right of the focus node
      expect(first.x).toBeCloseTo(second.x, 6);
      expect(first.x).toBeGreaterThan(centre);
      // P3 is a supertype of P2 and therefore one step further to the right
      const third = placed.find((p) => p.id === uri("p3"))!;
      expect(third.x).toBeGreaterThan(second.x);

      // Only the root label sits below its circle, the supertypes sit beside it
      expect([...svg.querySelectorAll("a > text")]).toHaveLength(4);
      // Three edges: focus to each supertype and P2 to P3
      expect(svg.querySelectorAll("path")).toHaveLength(3);
      expect(relations(svg)).toEqual(["superclass", "superclass", "superclass"]);
    });

    it("renders sibling supertypes and subtypes without any further level", () => {
      const svg = renderHierarchy(
        {
          parents: [
            node("focus", "Focus", "self"),
            node("s1", "S1", "superclass", uri("focus")),
            node("s2", "S2", "superclass", uri("focus")),
          ],
          children: [
            node("focus", "Focus", "self"),
            node("c1", "C1", "subclass", uri("focus")),
            node("c2", "C2", "subclass", uri("focus")),
          ],
        },
        700,
      );

      // The focus node plus two siblings on either side, each rendered once per tree
      expect(
        positions(svg)
          .map((p) => p.id)
          .sort(),
      ).toEqual([uri("focus"), uri("focus"), uri("s1"), uri("s2"), uri("c1"), uri("c2")].sort());

      const centre = svg.getAttribute("viewBox")!.split(",").map(Number)[2] / 2;
      // Both supertypes sit at the same depth right of the focus node, both subtypes at
      // the same depth left of it, and no node has a deeper neighbour to place against
      const depths = (names: string[]) => {
        const xs = positions(svg)
          .filter((p) => names.includes(p.id))
          .map((p) => p.x);
        expect(xs[0]).toBeCloseTo(xs[1], 6);
        return xs[0];
      };
      expect(depths([uri("s1"), uri("s2")])).toBeGreaterThan(centre);
      expect(depths([uri("c1"), uri("c2")])).toBeLessThan(centre);

      // Four edges only, one per sibling, each labelled with its relation
      expect(svg.querySelectorAll("path")).toHaveLength(4);
      expect(relations(svg).sort()).toEqual(["subclass", "subclass", "superclass", "superclass"]);
    });

    it("renders supertypes when the subtype hierarchy has no edges", () => {
      // Both stratify calls must resolve to a single root, so the parent chain and the
      // lone child datum each form their own tree. The subtype side has a single node
      // with no edges, which still renders as one circle labelled with its label.
      const svg = renderHierarchy(
        {
          parents: [node("focus", "Focus", "self"), node("s1", "S1", "superclass", uri("focus"))],
          children: [node("c0", "C0", "subclass")],
        },
        700,
      );

      expect(
        positions(svg)
          .map((p) => p.id)
          .sort(),
      ).toEqual([uri("focus"), uri("s1"), uri("c0")].sort());
      expect(svg.querySelector("desc")!.textContent).toBe(
        "Class hierarchy for Focus, with 1 supertype and 1 subtype.",
      );

      // One edge between focus and S1; the child datum renders unconnected
      expect(svg.querySelectorAll("path")).toHaveLength(1);
      expect(relations(svg)).toEqual(["superclass"]);
    });

    it("renders a branching subtype tree, labelling the intermediate node to the right", () => {
      const svg = renderHierarchy(
        {
          // The focus node is also a root of the parent tree, so sorting its single
          // supertype list exercises the same code path as a branching child list
          parents: [node("focus", "Focus", "self"), node("p1", "P1", "superclass", uri("focus"))],
          children: [
            node("focus", "Focus", "self"),
            node("b1", "B1", "subclass", uri("focus")),
            node("b2", "B2", "subclass", uri("focus")),
            node("c1", "C1", "subclass", uri("b1")),
          ],
        },
        800,
      );

      const centre = svg.getAttribute("viewBox")!.split(",").map(Number)[2] / 2;
      const branches = positions(svg).filter((p) => [uri("b1"), uri("b2")].includes(p.id));
      const leaf = positions(svg).find((p) => p.id === uri("c1"))!;

      // The two subtypes of the focus node share one depth, their subtype sits left of them
      expect(branches[0].x).toBeCloseTo(branches[1].x, 6);
      expect(leaf.x).toBeLessThan(branches[0].x);
      for (const branch of branches) {
        expect(branch.x).toBeLessThan(centre);
      }

      // The subtype tree is mirrored, so a node with its own subtypes is labelled to the
      // left and a leaf to the right of its circle
      const byTitle = (name: string) =>
        [...svg.querySelectorAll("a")].find(
          (anchor) => anchor.querySelector("title")!.textContent === uri(name),
        );
      for (const [name, x, anchor] of [
        ["b1", "6", "start"],
        ["b2", "-6", "end"],
        ["c1", "-6", "end"],
      ] as const) {
        expect(byTitle(name)!.querySelector("text")!.getAttribute("x")).toBe(x);
        expect(byTitle(name)!.querySelector("text")!.getAttribute("text-anchor")).toBe(anchor);
      }

      // Four edges: one supertype edge to the right and three subtype edges to the left
      expect(svg.querySelectorAll("path")).toHaveLength(4);
      expect(relations(svg).sort()).toEqual(["subclass", "subclass", "subclass", "superclass"]);
    });

    it("renders several roots and a branch in the subtype tree", () => {
      const svg = renderHierarchy(
        {
          parents: [node("a", "A", "self"), node("b", "B", "superclass", uri("a"))],
          children: [
            node("a", "A", "self"),
            node("c", "C", "subclass", uri("a")),
            node("d", "D", "subclass", uri("c")),
          ],
        },
        640,
      );

      // A (root of both trees), B (supertype), C and D (subtypes)
      expect(svg.querySelectorAll("a")).toHaveLength(5);
      const circles = [...svg.querySelectorAll("circle")].map((c) => c.getAttribute("r"));
      expect(circles.filter((r) => r === "2")).toHaveLength(3);
      expect(circles.filter((r) => r === "4")).toHaveLength(2);

      // Roots are centred, the subtype chain spreads out to the left of it
      for (const root of positions(svg).filter((p) => p.id === uri("a"))) {
        expect(root.y).toBeCloseTo(0, 6);
      }
      const subtypes = positions(svg).filter((p) => [uri("c"), uri("d")].includes(p.id));
      for (const subtype of subtypes) {
        expect(subtype.x).toBeLessThan(320);
      }

      // The subtype tree contains a chain of two edges, the parent tree one
      expect(svg.querySelectorAll("path")).toHaveLength(3);
      expect(relations(svg)).toEqual(["superclass", "subclass", "subclass"]);

      // Every node stays inside the visible area of the SVG: x within the horizontal
      // bounds (min-x, width), y centred around zero within the vertical bounds
      const [viewX0, , viewWidth, viewHeight] = svg.getAttribute("viewBox")!.split(",").map(Number);
      for (const anchor of svg.querySelectorAll("a")) {
        const [x, y] = anchor
          .getAttribute("transform")!
          .match(/translate\(([-\d.]+),([-\d.]+)\)/)!
          .slice(1)
          .map(Number);
        expect(x).toBeGreaterThanOrEqual(viewX0);
        expect(x).toBeLessThanOrEqual(viewX0 + viewWidth);
        expect(y).toBeGreaterThanOrEqual(-viewHeight / 2);
        expect(y).toBeLessThanOrEqual(viewHeight / 2);
      }
    });

    it("renders a deep subtype chain of leaf nodes", () => {
      const depth = 4;
      const focus = node("focus", "Focus", "self");
      const children: Datum[] = [focus];
      let parent = uri("focus");
      for (let i = 0; i < depth; i += 1) {
        const name = `level-${i}`;
        children.push(node(name, `Level ${i}`, "subclass", parent));
        parent = uri(name);
      }

      const svg = renderHierarchy({ parents: [focus], children }, 900);

      // The focus node is shared by both trees and every level links to its predecessor
      expect(svg.querySelectorAll("a")).toHaveLength(depth + 2);
      // The root of each tree is drawn larger, all four subtypes are not
      expect(
        [...svg.querySelectorAll("circle")].filter((c) => c.getAttribute("r") === "4"),
      ).toHaveLength(2);
      expect(relations(svg)).toEqual(Array.from({ length: depth }, () => "subclass"));

      // Every non-root node is labelled beside its circle rather than below it
      for (const anchor of [...svg.querySelectorAll("a")].filter(
        (a) => a.querySelector("circle")!.getAttribute("r") === "2",
      )) {
        expect(anchor.querySelector("text")!.getAttribute("x")).not.toBe("0");
        expect(anchor.querySelector("text")!.getAttribute("y")).toBe("0");
      }

      // The deepest subtype is the leftmost node of the drawing
      const leftmost = positions(svg).reduce((acc, p) => (p.x < acc.x ? p : acc));
      expect(leftmost.id).toBe(uri(`level-${depth - 1}`));
    });

    it("falls back to the first parent label when no node is the focus class", () => {
      // Both stratify calls resolve: each array forms its own chain. With no "self"
      // datum the summary falls through the whole label chain to the first parent's
      // label, while every node keeps its own label and edge.
      const svg = renderHierarchy(
        {
          parents: [
            node("p1", "First Parent", "superclass"),
            node("p2", "Second Parent", "superclass", uri("p1")),
          ],
          children: [node("c1", "Child One", "subclass")],
        },
        600,
      );

      expect(svg.querySelector("desc")!.textContent).toBe(
        "Class hierarchy for First Parent, with 2 supertypes and 1 subtype.",
      );

      const anchors = [...svg.querySelectorAll("a")];
      expect(anchors.map((a) => a.getAttribute("aria-label")).sort()).toEqual([
        "Child One",
        "First Parent",
        "Second Parent",
      ]);
    });
  });

  describe("resolveFocusLabel", () => {
    it("prefers the focus class over any other datum", () => {
      const data = {
        parents: [node("p1", "First Parent", "superclass")],
        children: [node("focus", "Focus", "self"), node("c1", "Child One", "subclass")],
      };
      expect(resolveFocusLabel(data)).toBe("Focus");
    });

    it("falls back to the first parent label when no node is the focus class", () => {
      const data = {
        parents: [
          node("p1", "First Parent", "superclass"),
          node("p2", "Second Parent", "superclass"),
        ],
        children: [node("c1", "Child One", "subclass")],
      };
      expect(resolveFocusLabel(data)).toBe("First Parent");
    });

    it("falls back to the first child label when neither array carries the focus class nor a parent", () => {
      // renderHierarchy itself cannot be handed an empty parents array (stratify
      // rejects it as rootless), so this defensive leg is exercised through the
      // helper, which does not depend on stratify.
      const data = {
        parents: [],
        children: [node("c1", "Child One", "subclass"), node("c2", "Child Two", "subclass")],
      };
      expect(resolveFocusLabel(data)).toBe("Child One");
    });
  });
});
