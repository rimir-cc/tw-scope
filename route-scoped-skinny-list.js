/*\
title: $:/plugins/rimir/scope/route-scoped-skinny-list.js
type: application/javascript
module-type: route

GET /scoped/<prefix>/recipes/default/tiddlers.json

Like core's `get-tiddlers-json` but filters and renames titles for the
scoped view:
  - system tiddlers (`$:/...`) pass through unchanged
  - tiddlers under `<prefix>` appear with their prefix stripped
  - everything else is omitted

`draft.of` / `draft.title` fields on stripped entries are also rewritten
back to their short form so drafts roundtrip cleanly.

\*/

"use strict";

var DEFAULT_FILTER = "[all[tiddlers]!is[system]sort[title]]";
var prefixUtils = require("$:/plugins/rimir/scope/prefix-utils.js");
var relinkBridge = require("$:/plugins/rimir/scope/relink-bridge.js");

exports.methods = ["GET"];

exports.path = /^\/scoped\/(.+?)\/recipes\/default\/tiddlers\.json$/;

exports.info = {
	priority: 100
};

exports.handler = function(request, response, state) {
	var prefix = state.params[0] + "/";
	var filter = state.queryParameters.filter || DEFAULT_FILTER;
	if(state.wiki.getTiddlerText("$:/config/Server/AllowAllExternalFilters") !== "yes") {
		if(state.wiki.getTiddlerText("$:/config/Server/ExternalFilters/" + filter) !== "yes") {
			console.log("Blocked attempt to GET scoped tiddlers.json with filter: " + filter);
			response.writeHead(403);
			response.end();
			return;
		}
	}
	if(state.wiki.getTiddlerText("$:/config/SyncSystemTiddlersFromServer") === "no") {
		filter += "+[!is[system]]";
	}
	var excludeFields = (state.queryParameters.exclude || "text").split(",");
	var titles = state.wiki.filterTiddlers(filter);
	var counter = relinkBridge.newCounter("skinny-list");
	var tiddlers = [];
	$tw.utils.each(titles, function(title) {
		var visibility = prefixUtils.titleVisibleInScope(title, prefix);
		if(!visibility.visible) return;
		var tiddler = state.wiki.getTiddler(title);
		if(!tiddler) return;
		// Strip the body before relinking — it would be excluded from the
		// response anyway, and skipping it saves a wikitext parse per tiddler.
		var thinFields = {};
		$tw.utils.each(tiddler.fields, function(value, name) {
			if(name !== "text") thinFields[name] = value;
		});
		var thin = new $tw.Tiddler(thinFields);
		thin = relinkBridge.stripScope(state.wiki, thin, prefix, counter);
		var fields = thin.getFieldStrings({exclude: excludeFields});
		fields.title = visibility.short;
		prefixUtils.stripDraftFields(fields, prefix);
		fields.revision = state.wiki.getChangeCount(title);
		fields.type = fields.type || "text/vnd.tiddlywiki";
		tiddlers.push(fields);
	});
	counter.finish();
	state.sendResponse(200, {"Content-Type": "application/json"}, JSON.stringify(tiddlers), "utf8");
};
