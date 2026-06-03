/*\
title: $:/plugins/rimir/scope/relink-bridge.js
type: application/javascript
module-type: library

Soft-dependency on flibbles/relink. When relink is installed in the wiki,
this module uses its operator API to translate every title-bearing surface
relink knows about (tags, list, parent, custom fields, filter operands,
macro arguments, wikitext links) between canonical and scoped form. When
relink is absent, all calls are no-ops and the routes fall back to plain
title/draft.* rewriting handled by prefix-utils.

Per-request reference counts are accumulated through a caller-supplied
counter object. When a counter's `.finish()` call sees that the threshold
was exceeded, a console hint is logged suggesting that caching would help.

\*/

"use strict";

var THRESHOLD_REFS_PER_REQUEST = 1000;
var THRESHOLD_REFS_PER_TIDDLER = 100;

var detected = null;
var relinkUtils = null;
var TiddlerContextCtor = null;

function detect() {
	if(detected !== null) return detected;
	try {
		if($tw.wiki.getTiddler("$:/plugins/flibbles/relink")) {
			relinkUtils = require("$:/plugins/flibbles/relink/js/utils.js");
			var Contexts = $tw.modules.applyMethods("relinkcontext");
			TiddlerContextCtor = Contexts && Contexts.tiddler;
			detected = !!TiddlerContextCtor;
		} else {
			detected = false;
		}
	} catch(e) {
		detected = false;
	}
	return detected;
}

// Operators we never want firing during scope translation:
//   `title`        — from flibbles/relink-titles. Derives renames of a
//                    tiddler's OWN title from path-prefix and lookup-pattern
//                    rules; on top of our explicit title strip/restore this
//                    double-applies and rewrites `<prefix>/foo` to
//                    `<prefix>/<prefix>/foo`.
//   `field-names`  — from flibbles/relink-fieldnames. Reports every field
//                    NAME on the tiddler as a referenced title; we'd then
//                    "rename" benign field names like `tags` or `caption`
//                    into prefixed nonsense and the operator would rewrite
//                    the actual field names accordingly.
var SKIPPED_OPERATORS = {title: true, "field-names": true};

function getOperators() {
	var all = relinkUtils.getModulesByTypeAsHashmap("relinkoperator", "name");
	var filtered = Object.create(null);
	for(var key in all) {
		if(!SKIPPED_OPERATORS[key]) {
			filtered[key] = all[key];
		}
	}
	return filtered;
}

function makeOptions(wiki, tiddler, counter) {
	// The wiki-level context is expensive to build (it compiles a filter and
	// scans all `$:/tags/Macro` / `$:/tags/Global` tiddlers via $tw.makeWidget).
	// Cache it for the duration of the request via the counter so a skinny-list
	// poll over many tiddlers pays this cost once.
	var wikiCtx;
	if(counter && counter._wikiCtx && counter._wiki === wiki) {
		wikiCtx = counter._wikiCtx;
	} else {
		wikiCtx = relinkUtils.getWikiContext(wiki);
		if(counter) {
			counter._wiki = wiki;
			counter._wikiCtx = wikiCtx;
		}
	}
	// Per-tiddler context — `options.settings.title` is what namespace's
	// `relink-prettylink` rule reads to know which source the link is in
	// (drives walk-up / context / self-prefix resolution).
	var settings = new TiddlerContextCtor(wiki, wikiCtx, tiddler.fields.title);
	return {
		settings: settings,
		wiki: wiki
	};
}

function enumerateReferences(tiddler, options) {
	var seen = Object.create(null);
	var operators = getOperators();
	for(var op in operators) {
		operators[op].report(tiddler, function(title) {
			if(typeof title === "string" && title.length > 0) {
				seen[title] = true;
			}
		}, options);
	}
	return Object.keys(seen);
}

function applyOneRename(tiddler, fromTitle, toTitle, options) {
	var entries = Object.create(null);
	var operators = getOperators();
	for(var op in operators) {
		operators[op].relink(tiddler, fromTitle, toTitle, entries, options);
	}
	var changes = {};
	var changed = false;
	for(var field in entries) {
		if(entries[field].output !== undefined) {
			changes[field] = entries[field].output;
			changed = true;
		}
	}
	return changed ? new $tw.Tiddler(tiddler, changes) : tiddler;
}

function isSystemTitle(title) {
	return typeof title === "string" && title.indexOf("$:/") === 0;
}

exports.isAvailable = detect;

exports.newCounter = function(label) {
	return {
		label: label,
		refs: 0,
		tiddlers: 0,
		finish: function() {
			if(this.refs > THRESHOLD_REFS_PER_REQUEST) {
				console.log("rimir/scope[" + this.label + "]: " + this.refs
					+ " relink refs across " + this.tiddlers
					+ " tiddlers (threshold " + THRESHOLD_REFS_PER_REQUEST
					+ ") — consider adding a skinny-list cache.");
			}
		}
	};
};

function rewrite(wiki, tiddler, prefix, counter, decide) {
	if(!detect()) return tiddler;
	var options = makeOptions(wiki, tiddler, counter);
	var refs = enumerateReferences(tiddler, options);
	if(counter) {
		counter.refs += refs.length;
		counter.tiddlers += 1;
		if(refs.length > THRESHOLD_REFS_PER_TIDDLER) {
			console.log("rimir/scope[" + counter.label + "]: tiddler '"
				+ tiddler.fields.title + "' has " + refs.length
				+ " relink refs (threshold " + THRESHOLD_REFS_PER_TIDDLER + ")");
		}
	}
	for(var i = 0; i < refs.length; i++) {
		var from = refs[i];
		var to = decide(from, prefix);
		if(to !== null && to !== from) {
			tiddler = applyOneRename(tiddler, from, to, options);
		}
	}
	return tiddler;
}

/*
Outbound (canonical → scoped). Every title reference that starts with the
prefix becomes its stripped short form. System tiddlers and out-of-scope
references are left as-is.
*/
exports.stripScope = function(wiki, tiddler, prefix, counter) {
	return rewrite(wiki, tiddler, prefix, counter, function(from, p) {
		if(isSystemTitle(from)) return null;
		if(from.indexOf(p) === 0) return from.substr(p.length);
		return null;
	});
};

/*
Inbound (scoped → canonical). Every non-system reference that doesn't
already start with the prefix gets the prefix prepended. This is the
"silent prefix" rule — a scoped tab cannot reference a top-level tiddler
that shares a name with an in-scope tiddler.
*/
exports.restoreScope = function(wiki, tiddler, prefix, counter) {
	return rewrite(wiki, tiddler, prefix, counter, function(from, p) {
		if(isSystemTitle(from)) return null;
		if(from.indexOf(p) === 0) return null;
		return p + from;
	});
};
