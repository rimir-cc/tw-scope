/*\
title: $:/plugins/rimir/scope/route-scoped-put-tiddler.js
type: application/javascript
module-type: route

PUT /scoped/<prefix>/recipes/default/tiddlers/<short-title>

Restore the prefix on the URL-derived title and on the incoming
`title` / `draft.of` / `draft.title` fields, then write through to the
canonical wiki store. Mirrors core `put-tiddler.js`.

\*/

"use strict";

var prefixUtils = require("$:/plugins/rimir/scope/prefix-utils.js");
var relinkBridge = require("$:/plugins/rimir/scope/relink-bridge.js");

exports.methods = ["PUT"];

exports.path = /^\/scoped\/(.+?)\/recipes\/default\/tiddlers\/(.+)$/;

exports.info = {
	priority: 100
};

exports.handler = function(request, response, state) {
	var prefix = state.params[0] + "/";
	var shortTitle = $tw.utils.decodeURIComponentSafe(state.params[1]);
	var fullTitle = prefixUtils.restoreTitle(shortTitle, prefix);
	var fields = $tw.utils.parseJSONSafe(state.data);
	// Pull up any subfields in the `fields` object (core does this too)
	if(fields.fields) {
		$tw.utils.each(fields.fields, function(field, name) {
			fields[name] = field;
		});
		delete fields.fields;
	}
	if(fields.revision) {
		delete fields.revision;
	}
	// Honour the skinny-tiddler convention: preserve existing text if the
	// client never fetched the full version.
	if(fields._is_skinny !== undefined) {
		var existing = state.wiki.getTiddler(fullTitle);
		if(existing) {
			fields.text = existing.fields.text;
		}
		delete fields._is_skinny;
	}
	prefixUtils.restoreDraftFields(fields, prefix);
	var incoming = new $tw.Tiddler(fields, {title: fullTitle});
	var counter = relinkBridge.newCounter("put-tiddler");
	incoming = relinkBridge.restoreScope(state.wiki, incoming, prefix, counter);
	counter.finish();
	state.wiki.addTiddler(incoming);
	var changeCount = state.wiki.getChangeCount(fullTitle).toString();
	response.writeHead(204, "OK", {
		Etag: "\"default/" + encodeURIComponent(shortTitle) + "/" + changeCount + ":\"",
		"Content-Type": "text/plain"
	});
	response.end();
};
