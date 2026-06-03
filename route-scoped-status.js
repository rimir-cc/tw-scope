/*\
title: $:/plugins/rimir/scope/route-scoped-status.js
type: application/javascript
module-type: route

GET /scoped/<prefix>/status

Mirror of core `/status` for scoped sessions. The browser's tiddlyweb
syncer requests `<host>status` first to discover the recipe name; we
return the same payload the core route would.

\*/

"use strict";

exports.methods = ["GET"];

exports.path = /^\/scoped\/(.+)\/status$/;

exports.info = {
	priority: 100
};

exports.handler = function(request, response, state) {
	var text = JSON.stringify({
		username: state.authenticatedUsername || state.server.get("anon-username") || "",
		anonymous: !state.authenticatedUsername,
		read_only: !state.server.isAuthorized("writers", state.authenticatedUsername),
		logout_is_available: false,
		space: {
			recipe: "default"
		},
		tiddlywiki_version: $tw.version
	});
	state.sendResponse(200, {"Content-Type": "application/json"}, text, "utf8");
};
