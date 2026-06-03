/*\
title: $:/plugins/rimir/scope/route-scoped-get-tiddler.js
type: application/javascript
module-type: route

GET /scoped/<prefix>/recipes/default/tiddlers/<short-title>

Restore the prefix on the URL-derived title, fetch the canonical tiddler,
and return it with the title field stripped back to its scoped form.
Mirrors the structure of core `get-tiddler.js`.

\*/

"use strict";

var prefixUtils = require("$:/plugins/rimir/scope/prefix-utils.js");
var relinkBridge = require("$:/plugins/rimir/scope/relink-bridge.js");

var knownFields = [
	"bag", "created", "creator", "modified", "modifier", "permissions", "recipe", "revision", "tags", "text", "title", "type", "uri"
];

exports.methods = ["GET"];

exports.path = /^\/scoped\/(.+?)\/recipes\/default\/tiddlers\/(.+)$/;

exports.info = {
	priority: 100
};

exports.handler = function(request, response, state) {
	var prefix = state.params[0] + "/";
	var shortTitle = $tw.utils.decodeURIComponentSafe(state.params[1]);
	var fullTitle = prefixUtils.restoreTitle(shortTitle, prefix);
	var tiddler = state.wiki.getTiddler(fullTitle);
	if(!tiddler) {
		response.writeHead(404);
		response.end();
		return;
	}
	var counter = relinkBridge.newCounter("get-tiddler");
	tiddler = relinkBridge.stripScope(state.wiki, tiddler, prefix, counter);
	counter.finish();
	var tiddlerFields = {};
	$tw.utils.each(tiddler.fields, function(field, name) {
		var value = tiddler.getFieldString(name);
		if(knownFields.indexOf(name) !== -1) {
			tiddlerFields[name] = value;
		} else {
			tiddlerFields.fields = tiddlerFields.fields || {};
			tiddlerFields.fields[name] = value;
		}
	});
	tiddlerFields.title = shortTitle;
	prefixUtils.stripDraftFields(tiddlerFields, prefix);
	tiddlerFields.revision = state.wiki.getChangeCount(fullTitle);
	tiddlerFields.bag = "default";
	tiddlerFields.type = tiddlerFields.type || "text/vnd.tiddlywiki";
	state.sendResponse(200, {"Content-Type": "application/json"}, JSON.stringify(tiddlerFields), "utf8");
};
