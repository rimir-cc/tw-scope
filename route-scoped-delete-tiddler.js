/*\
title: $:/plugins/rimir/scope/route-scoped-delete-tiddler.js
type: application/javascript
module-type: route

DELETE /scoped/<prefix>/bags/default/tiddlers/<short-title>

Restore the prefix on the URL-derived title, then delete the canonical
tiddler. Mirrors core `delete-tiddler.js`.

\*/

"use strict";

var prefixUtils = require("$:/plugins/rimir/scope/prefix-utils.js");

exports.methods = ["DELETE"];

exports.path = /^\/scoped\/(.+?)\/bags\/default\/tiddlers\/(.+)$/;

exports.info = {
	priority: 100
};

exports.handler = function(request, response, state) {
	var prefix = state.params[0] + "/";
	var shortTitle = $tw.utils.decodeURIComponentSafe(state.params[1]);
	var fullTitle = prefixUtils.restoreTitle(shortTitle, prefix);
	state.wiki.deleteTiddler(fullTitle);
	response.writeHead(204, "OK", {"Content-Type": "text/plain"});
	response.end();
};
