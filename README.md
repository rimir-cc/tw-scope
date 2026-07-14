# tw-scope

Per-tab scoped views for TiddlyWiki Node.js server mode. Open a browser tab at `/scoped/<path>/` to see tiddlers under that prefix with the prefix stripped from their titles; the server stores them canonically. One server, many parallel scoped tabs.

## How it works

The scope is the URL path. A handler at `/scoped/<prefix>/` serves the standard TW bootstrap with two extra tiddlers injected:

- `$:/config/tiddlyweb/host` = `/scoped/<prefix>/` — routes the syncer through the scoped endpoints
- `$:/temp/rimir/scope/active-prefix` = `<prefix>/` — marker readable from wikitext

Each syncer call (`status`, skinny-list, fat-tiddler GET/PUT/DELETE) is handled by a scoped route that strips the prefix on the way out and restores it on the way in.

## Quick start

1. Install the plugin in your wiki's `tiddlywiki.info` `plugins` list.
2. Restart the server.
3. Open the wiki, switch to the **Scope** tab in the sidebar.
4. Enter a path prefix (e.g. `work/mgm/customers/foo`) and click *Open scope*. A new tab opens at `/scoped/work/mgm/customers/foo/` with the stripped view.
5. *Optional:* fill the **open into** field first (e.g. `$:/scoped-tools/dashboard`, or `[[Note A]] [[Note B]]` for several) to land the scope directly on those tiddlers.

## Scope-domain tools

Every system tiddler (`$:/...`) is reachable from every scope, including user-authored ones — they are baked into each scoped tab's bootstrap. So a view or dashboard authored under a `$:/scoped-tools/...` convention appears unchanged in every scope with no extra config (shared: one canonical copy). For a per-scope variant, store it under the scope prefix so it round-trips as a normal in-scope tiddler.

The launcher's **open into** field opens a scope straight at one or several tiddlers via a permaview hash (`/scoped/<prefix>/#:<story-filter>`). The into-text is passed through verbatim and evaluated in the scoped tab's own namespace, so write titles in scoped terms (short in-scope names, full `$:/…` tool titles); wrap multi-word titles in `[[…]]`.

## Relink integration (soft dependency)

If [`flibbles/relink`](https://github.com/flibbles/tw5-relink) is installed in the wiki, scope uses its `relinkoperator` API to translate every title-bearing surface relink knows about — tags, `list`, `parent`, custom fields configured via the relink UI, filter operands, macro arguments, wikitext refs in tiddler bodies. The same config that governs in-wiki renames governs scope translation. Without relink, only `title`, `draft.of`, and `draft.title` are rewritten.

The relink pass is a per-request transformation: the canonical wiki store is only touched when a scoped tab saves, and only for that one tiddler. Other tabs are unaffected.

## Namespace integration (soft dependency)

If [`rimir/namespace`](https://github.com/rimir-cc/tw-namespace) is also installed, scope builds a relink **tiddler-context** per processed tiddler so namespace's `relink-prettylink` rule receives `options.settings.title` and runs its full smart-resolution. Short body refs like `[[bar]]` are preserved verbatim when the canonical walk-up still routes them to the same in-scope target; ambiguous refs are pinned to the absolute form via the label-target syntax.

## Limitations

- **Silent prefix on field-type refs.** Tag values, `list`, `parent`, and custom title-typed fields written from a scoped tab are unconditionally prefixed; a scoped tab cannot tag with a top-level name that shares text with anything in the scope. (Body wikitext refs follow the smart namespace rule above when `rimir/namespace` is installed.)
- Scope paths may not contain the literal segments `recipes`, `bags`, or `status`.
- No skinny-list cache yet — a console hint suggests adding one if relink work exceeds 1000 refs per request.

## License

MIT.
