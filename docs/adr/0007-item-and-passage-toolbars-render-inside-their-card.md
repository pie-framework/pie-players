# 0007 — Item and passage toolbars render inside their card

Status: Accepted, 2026-12-08

Owner: PIE Players maintainers

## Decision

An item's or passage's toolbar renders inside that item's or passage's card. A
host chooses where in the card with `card-toolbar-position`: a bar in the header
row (`top`) or a rail along the card's trailing edge (`right`). The section
player offers no way to render a card's toolbar elsewhere, and item tools never
join the section toolbar. A section with one item therefore shows the item rail
at the card's trailing edge beside a `right` section toolbar: two adjacent
rails, not one merged rail.

## Constraint

`<pie-item-toolbar>` is bound to its item by DOM ancestry. Three parts of that
binding come from the card, and a toolbar outside it has to recreate them:

- The item, its id, its canonical id and the scope element its tools act on
  come from the enclosing `<pie-item-scope>` or `<pie-passage-shell>` context.
  `item`, `item-id` and `scopeElement` can be set on the toolbar directly; the
  canonical id cannot, and falls back to the item id. Element-grain tool state
  and tool policy are keyed by the canonical id. A host can supply it only by
  wrapping its toolbar in a second `<pie-item-scope canonical-item-id>`, which
  registers the item twice and leaves that scope's lifetime to the host.
- A tool registered with `container: 'content-boundary'` (the line reader,
  magnification, the ruler, the protractor) mounts at the nearest
  `[data-pie-tool-overlay-boundary]` ancestor of the toolbar. From outside the
  card that is some other boundary or none, and the overlay is framed by the
  wrong box. Nothing on the toolbar overrides this.
- The toolbar's tool instances are keyed by its `scope-id` and `item-id`. A
  rail shared across items has to reset both on every navigation, from a host
  or a layout that does not own the item.

## Supporting reason

This is the composition-context pattern
([composition context](../architecture/composition-context.md)): the container
publishes a fact and descendants resolve it. Toolbar position is such a fact,
published by the layout element or the kernel host through the card render
context and resolved by each card. A toolbar outside its card inverts the pattern: the host pushes
the item to the toolbar, and has to push it again on every item change, which
is the push channel the pattern exists to avoid.

## Rejected alternatives

- **A host-rendered `<pie-item-toolbar>` bound by property**, beside a card
  rendering none, wrapped in a host-owned `<pie-item-scope>` for the canonical
  id. The item registers twice, the overlay boundary stays wrong, and the host
  owns rebinding on navigation.
- **A layout-published outlet the card portals its toolbar into.** The card
  stays the owner and pushes the binding itself, which fixes rebinding. It
  still needs a canonical-id property on the toolbar, overlay boundaries
  resolved from the scope element instead of the toolbar, and tool state that
  survives the toolbar moving between items. It is the path if one merged rail
  becomes a requirement.
- **Item tools in the section toolbar.** It removes the item/section tool
  distinction: an item's settings govern only its own toolbar, and tool policy
  places tools by level.

## Trade-off

A deliberate trade: the binding, the overlay frame and tool state need no new
mechanism, at the cost of two rails where one merged rail is wanted.

## Consequences

- Reopen this record before building the outlet; its three toolkit changes are
  the scope of that work.
