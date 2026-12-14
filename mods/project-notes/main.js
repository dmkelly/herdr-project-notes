// One mod, two blocks: the layout places { "part": "button" } in the top bar
// and a plain copy as the panel.
import { View } from "gpui-kit";
import { props } from "herdr";
import * as button from "./button.js";
import * as panel from "./panel.js";

export default class ProjectNotes extends View {
  init(_props, cx) {
    this.part = props()?.part === "button" ? button : panel;
    this.part.init(this, cx);
  }

  render(cx) {
    return this.part.render(this, cx);
  }

  async close() {
    await this.part.close?.(this);
  }
}
