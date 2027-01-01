import assert from "node:assert";
import { cleanText } from "./cleanText";
const raw = "&lt;div class=&quot;content-intro&quot;&gt;&lt;h3&gt;About Ritual&amp;nbsp;&lt;/h3&gt; &lt;p&gt;Ritual is building a sovereign layer&lt;/p&gt;";
const out = cleanText(raw);
assert.ok(!/[<>]|&\w+;/.test(out), out);
assert.match(out, /^About Ritual\nRitual is building a sovereign layer$/);
assert.equal(cleanText("Plain text, no tags"), "Plain text, no tags");
assert.equal(cleanText("<p>Do:</p><ul><li>One</li><li>Two</li></ul><p>End</p>"), "Do:\n- One\n- Two\nEnd");
console.log("cleanText ok");
