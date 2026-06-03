/*\
title: $:/plugins/rimir/scope/prefix-utils.js
type: application/javascript
module-type: library

Shared helpers for the rimir/scope plugin. All routes import this module
to translate between the canonical (full-path) titles stored on the server
and the stripped (short) titles seen by a scoped browser session.

A "scope" is identified by a prefix string ending in `/` (e.g. `work/mgm/`).
The prefix is captured from the URL path: `/scoped/<prefix>/...`.

\*/

"use strict";

var DRAFT_FIELDS = ["draft.of", "draft.title"];

function isSystemTitle(title) {
	return typeof title === "string" && title.indexOf("$:/") === 0;
}

/*
Extract the prefix from a URL path. The path must start with `/scoped/`.
Returns the prefix string WITH trailing slash (e.g. `x/y/z/`), or null if
the path is not a scoped path.
*/
exports.extractPrefixFromUrl = function(pathname) {
	var match = /^\/scoped\/(.+?)\/(?:$|status|recipes\/|bags\/)/.exec(pathname);
	return match ? match[1] + "/" : null;
};

exports.isSystemTitle = isSystemTitle;

/*
Test whether a full-form title should appear in a given scope, and return
its short form if so.

Result shape:
  { visible: true,  short: "<stripped title>" }   in-scope or system
  { visible: false }                                out-of-scope

System tiddlers (titles starting with `$:/`) always pass through with the
full title — plugins, settings, state must remain reachable from the
scoped session.
*/
exports.titleVisibleInScope = function(title, prefix) {
	if(isSystemTitle(title)) {
		return {visible: true, short: title};
	}
	if(prefix && title.indexOf(prefix) === 0) {
		return {visible: true, short: title.substr(prefix.length)};
	}
	return {visible: false};
};

/*
Restore a short (scoped) title to its full form. System tiddlers pass
through unchanged.
*/
exports.restoreTitle = function(shortTitle, prefix) {
	if(isSystemTitle(shortTitle)) return shortTitle;
	if(!prefix) return shortTitle;
	return prefix + shortTitle;
};

/*
Rewrite the `draft.of` / `draft.title` fields on an incoming PUT payload so
the draft records the FULL canonical title (matching the renamed-to-real
roundtrip).
*/
exports.restoreDraftFields = function(fields, prefix) {
	if(!prefix) return;
	DRAFT_FIELDS.forEach(function(name) {
		var value = fields[name];
		if(value && !isSystemTitle(value) && value.indexOf(prefix) !== 0) {
			fields[name] = prefix + value;
		}
	});
};

/*
Rewrite the `draft.of` / `draft.title` fields on an outgoing GET payload so
the scoped browser sees the SHORT title.
*/
exports.stripDraftFields = function(fields, prefix) {
	if(!prefix) return;
	DRAFT_FIELDS.forEach(function(name) {
		var value = fields[name];
		if(value && !isSystemTitle(value) && value.indexOf(prefix) === 0) {
			fields[name] = value.substr(prefix.length);
		}
	});
};
