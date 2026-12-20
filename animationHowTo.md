# Background Animation Editor

Paint the triangle grid, commit your changes as frames, and choose how each transition moves across the grid. The editor opens with a dark starting frame.

- [Open the editor](#open-the-editor)
- [Make your first animation](#make-your-first-animation)
- [Paint and recolor](#paint-and-recolor)
- [Control the transition](#control-the-transition)
- [Edit timing on committed frames](#edit-timing-on-committed-frames)
- [Save, reuse, and combine work](#save-reuse-and-combine-work)
- [Put your animation on the portfolio](#put-your-animation-on-the-portfolio)

## Open the editor

1. Run `npm run serve-static` or `npm run serve-hot` from the repo and open `http://localhost:8000/editor/`.
2. Drag the **Move panel** handle to reposition the toolbox. Press `A` to show or hide it, or `T` to move it clockwise through the four corners.

To return to the regular portfolio, open `http://localhost:8000/`.

Saved work belongs to the browser profile and origin. Use the same hostname and port when you come back. [Editor mode source](src/globals.ts)

## Make your first animation

1. Click a color swatch, choose **hexes** under **cursormode**, and click or drag across the grid to paint a few shapes.
2. Leave **w** at `0`, **f** at `0.25`, and **timing** at **none**. Click **frame** or press `F` to commit the drawing.
3. Choose another color and paint a different part of the grid. Set **w** to `0.3`, choose **swipe right**, and commit another frame.
4. Click **play** or press `P`. Repeat to pause or resume. To replay from the beginning at any time, click **restart** or press `B`. When playback finishes, the editor returns to your working drawing.
5. Type a name into **name**, then click **save** or press `K`.

> Commit any painting you want included before you preview or save.

[Frame and playback source](src/editor/index.ts)

## Paint and recolor

| Action | Controls |
| --- | --- |
| Paint with the primary color | Click one of the ten swatches or press its number, `0`–`9`, from left to right. Click a triangle or drag across several. |
| Paint with the alternate color | Hold `Shift` while clicking a swatch to choose the alternate. Hold `Shift` while painting to use it. |
| Protect the alternate color | Hold `Z` while painting to skip triangles that already have the alternate color. |
| Replace one color across the grid | Set the old color as the alternate and the replacement as the primary. Click **recolor** or press `R`. |
| Fill the grid | Choose the primary color and press `C`. |
| Cycle colors | Click **cycle** to advance every triangle one palette slot. Slot 9 wraps to 0. Undo reverses the whole cycle. |
| Scatter random colors | Click **rand**. Each triangle has a 70% chance of being assigned a random palette entry, which can also match its existing color. |
| Undo | Click **undo** or press `Ctrl+Z` (`Command+Z` on macOS). Undo can step through individual brush stamps, including stamps made during a drag. Undoing a frame commit reopens its changes for editing. During playback, Undo stops the preview and returns to your drawing. |

Swatch `0` uses its base color on every row. The editor, homepage, and project pages apply row-based shades to swatches `1`–`9`. **Recolor** and `Z` match the specific swatch you chose. Click out of the toolbox’s text fields before using shortcuts. [Palette](src/patterns/palettes.ts) · [Painting controls](src/editor/uiControls.ts)

### Brush shapes

Choose a **cursormode** from the dropdown, press `Q` to cycle forward, or press `Shift`+`Q` to cycle backward.

| Brush | What it paints |
| --- | --- |
| **normal** | One triangle. |
| **hexes** | Six triangles arranged as a hexagon. |
| **quad 1**, **quad 2**, **quad 3** | Two adjacent triangles. The first two use opposite row neighbors, and the third uses a neighbor in the same row. |
| **line 1**, **line 2** | Three triangles along the column or row, respectively. |
| **line 3**, **line 4** | Five triangles along the column or row, respectively. |
| **large** | Six triangles across three rows and two columns. |
| **left**, **right** | One triangle of the matching orientation. |
| **left 2**, **right 2** | Up to five triangles of the matching orientation. Start the stamp on a triangle facing that way. |
| **fill** | Click to fill a connected region. One **undo** reverses the whole fill. |

### Select and copy triangles

Hold `Ctrl` or `Command` with any brush. Click to toggle a triangle. Start a drag on an unselected triangle to add the whole stroke, or on a selected triangle to deselect the whole stroke. Release the mouse to finish. The dotted outline stays visible as you paint or switch brushes.

Use `Ctrl+C` to copy the selected colors and `Ctrl+V` to paste at the hovered triangle with any brush. On macOS you can also use `Command+C` and `Command+V`. The editor keeps the copied shape even after you deselect its triangles.

The first selected triangle anchors the copied shape. Pasting onto an opposite-facing triangle mirrors the shape horizontally. Triangles outside the grid are clipped. Undo reverses one paste.

## Control the transition

| Control | What it does |
| --- | --- |
| **w** | Wait in seconds before the transition starts. Defaults to `0`. A negative wait starts the frame early and can overlap transitions on different triangles. |
| **f** | Fade time in seconds for each changed triangle. Defaults to `0.25`. Use `0` for an instant change at each triangle’s scheduled start. |
| **timing** | Staggers the starts of the changed triangles. Use the dropdown, `W` to cycle forward, or `Shift`+`W` to cycle backward. |
| **t** | Shows the current edit time, which advances by wait plus fade on each frame commit. During playback it shows the playhead time. A staggered transition can extend past the nominal frame end. |
| **rate** | Sets preview speed when you start a fresh preview. Use `1` for normal speed, `0.5` for half speed, or `2` for double speed. |

You can change wait, fade, or timing while a drawing is still uncommitted. To add a hold, commit another frame with the same drawing and a positive wait. If a triangle refuses to take a new color, its proposed transition may overlap a previously committed transition on that triangle. Increase the wait or adjust the timing and try again. [Frame timing source](src/editor/index.ts) · [Overlap checks](src/editor/tweenBlocks.ts)

### Timing presets

| Preset | Effect |
| --- | --- |
| **none** | All changed triangles start together. |
| **swipe right**, **swipe left** | Sweeps in the named direction. Slow, standard, and fast use roughly `1`, `0.5`, and `0.2` seconds of stagger across the grid, respectively. |
| **diag 1** | Long, smooth sweep from lower left toward upper right. |
| **diag 2** | Faster sweep from lower left toward upper right, with alternating triangles staggered. |
| **diag 3** | Smooth sweep from lower right toward upper left, with a stronger bottom-to-top progression. |
| **diag 4** | Sweep from lower left toward upper right, with a stronger bottom-to-top progression and alternating triangles staggered. |
| **rand** | Gives changed triangles random start offsets of up to one second. |
| **rand swipe** | Sweeps upward with random variation. |
| **center** | Starts near the center and spreads outward. |
| **hex thing** | Plays a repeating hexagon-like timing pattern with a diagonal drift. |

The two random timing options can vary with each fresh playback. [Timing presets source](src/patterns/timingFunctions.ts)

## Edit timing on committed frames

1. Save the animation, load it by name, then click the **timing** button.
2. Edit **wait**, **fade**, or **timingfunc** in the row for the frame you want to change.
3. Play the animation to see the rows and the strip above them highlight as playback progresses.
4. Save to keep your edits.

**Use tgroups** starts checked. When adjacent frames have identical timing at load time, editing the first row of the group applies the edited value to the following rows in that group. Uncheck it to edit a row individually.

With **use tgroups** checked, dots beside the rows cycle through blue, red and yellow. Each group shares a color. The table refreshes when you commit, undo a commit, load or append frames. Timing edits bypass Undo, so save under a separate name before making changes you may want to reverse. [Timing panel source](src/editor/uiControls.ts) · [Frame editing source](src/editor/index.ts)

## Save, reuse, and combine work

| Action | Controls |
| --- | --- |
| Save an animation | Type a **name**, then click **save** or press `K`. Saving under the same name overwrites that entry. |
| Reopen an animation | Enter its **name**, then click **load** or press `L`. Loading replaces the working sequence and shows the loaded animation’s last grid. Save your current sequence first if you want to keep it. |
| Append another animation | Commit any unfinished painting, type the saved clip’s **name**, and click **add**. It appends the clip after your current sequence, skipping the clip’s first frame. Use a new name to save the combined version. |
| Save a reusable drawing | Type a **gridname** and click **save grid**. This captures the current colors, including uncommitted painting. |
| Use a saved drawing in a frame | Enter its **gridname** and click **load grid**. The drawing becomes the target for the current frame’s color changes, using its wait, fade, and timing. Click **frame** to commit it. |

Commit at least one frame after the starting frame to enable animation saving. After saving, click **unsave** or **unsave grid** to restore the previous saved version. For a new name, this removes the new save. Your working drawing stays in the editor. Editing the drawing or frames, loading work, changing the relevant name or reloading the page ends recovery. The `K` shortcut only saves.

Animations and grids have separate browser storage keys (`editor:animation:<name>` and `editor:grid:<name>`), so they can share a name. Older unprefixed saves are copied into the correct namespace when successfully loaded. The **load**, **add**, and **load grid** controls expect names that already exist. Keep track of the names you use, since the editor has no saved-item picker. [Save and load source](src/editor/index.ts) · [Animation loading source](src/editor/deserializer.ts)

## Put your animation on the portfolio

1. Save the finished animation in the editor and read its encoded value in the browser console. Substitute your saved animation’s name.

   ```js
   localStorage.getItem('editor:animation:my-animation');
   ```

2. Use the returned string as the value of `pattern0` in [pattern0.ts](src/patterns/pattern0.ts).
3. Run `npm run build:site`.
4. Switch back to regular portfolio mode and scroll the page to see the animation. The public page maps scroll position to the animation timeline. [Public playback source](src/dom/siteBackground.ts)

### Set the animation range for each page

Edit the `id="outer"` background element in the page's HTML. Set
`data-animation-start` and `data-animation-end` to fractions of the full
animation duration, from `0` (beginning) to `1` (end).

For example, two pages can use the same `data-project-background` animation
with different ranges.

- First half — `data-animation-start="0" data-animation-end="0.5"`
- Second half — `data-animation-start="0.5" data-animation-end="1"`

Scroll from the top to the bottom of the page to play its selected range.
Equal values hold a single point, and an end below the start plays in reverse.
Project pages default to 0.12–1 to skip the opening blank grid.
The homepage defaults to 0–1. These HTML settings can be changed without
rebuilding the animation.
