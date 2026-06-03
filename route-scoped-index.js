/*\
title: $:/plugins/rimir/scope/route-scoped-index.js
type: application/javascript
module-type: route

GET /scoped/<prefix>/

Renders `$:/core/save/empty` — system tiddlers (plugins, themes, settings)
only, NO user tiddlers — then injects a tiddler-store script tag that sets:

  $:/config/tiddlyweb/host           = /scoped/<prefix>/
  $:/temp/rimir/scope/active-prefix  = <prefix>/

The empty bootstrap keeps out-of-scope user content out of the browser's
initial wiki store. The syncer then fetches the scoped subset (stripped)
via `/scoped/<prefix>/recipes/default/tiddlers.json` and friends.

The override host tiddler routes every subsequent syncer call through the
scoped endpoints. The prefix tiddler is a marker readable from wikitext.

\*/

"use strict";

var SCOPED_ROOT_TIDDLER = "$:/core/save/empty";

exports.methods = ["GET"];

exports.path = /^\/scoped\/(.+)\/$/;

exports.info = {
	priority: 100
};

exports.handler = function(request, response, state) {
	var prefix = state.params[0];
	var html = state.wiki.renderTiddler(
		state.server.get("root-render-type"),
		SCOPED_ROOT_TIDDLER
	);
	var scopedHost = "/scoped/" + prefix + "/";
	var storeTiddlers = [
		{
			title: "$:/config/tiddlyweb/host",
			text: scopedHost,
			type: "text/vnd.tiddlywiki"
		},
		{
			title: "$:/temp/rimir/scope/active-prefix",
			text: prefix + "/",
			type: "text/vnd.tiddlywiki"
		}
	];
	var injection = '<script class="tiddlywiki-tiddler-store" type="application/json">' +
		JSON.stringify(storeTiddlers) +
		'</script>';
	// Inject BEFORE the boot kernel — boot.js runs synchronously as soon
	// as its inline <script> tag is parsed, so any tiddler-store added
	// after that point is invisible to loadTiddlersBrowser.
	var bootKernelMarker = '<div id="bootKernelPrefix"';
	var bootIdx = html.indexOf(bootKernelMarker);
	if(bootIdx !== -1) {
		html = html.substring(0, bootIdx) + injection + html.substring(bootIdx);
	} else if(html.indexOf("</body>") !== -1) {
		html = html.replace("</body>", injection + "</body>");
	} else {
		html = html + injection;
	}
	state.sendResponse(200, {
		"Content-Type": state.server.get("root-serve-type")
	}, html);
};
