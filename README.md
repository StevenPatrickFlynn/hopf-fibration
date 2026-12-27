# The Hopf fibration

Every point on a sphere corresponds to a circle in the three-sphere. Pick two distinct points and the two circles link once. How can a whole sphere’s worth of circles fit together this way?

**The Hopf fibration** is a freely available educational resource and source-available software by Steven Flynn. Choose how many linked circles to draw on the home page, then rotate the same configuration in the 3D explorer. Drag the small sphere to turn it and follow a pin’s matching fibre in the large view. A 26-second introduction shows how a pair of linked circles grows into a family.

**[Open the live explorer](https://stevenpatrickflynn.github.io/hopf-fibration/)** in a browser with WebGL enabled.

<p align="center">
  <img src="assets/explorer.png" width="580" alt="Twenty-four pins on the equator of the base sphere and their linked fibres on the Clifford torus">
</p>

## Permissions and attribution

**You’re welcome to teach with this project, learn from it and use it for non-commercial academic research.** You can run it in a lecture, put it on your course site, translate an explanation, adapt a figure for your slides or share a modified explorer with colleagues and students. Ordinary academic teaching is expressly permitted at universities that charge tuition. You do not need to ask first for these uses.

- **Explanations and figures** are licensed under [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). The [additional academic permission](LICENSE.md#additional-permission-for-teaching-and-research) expressly covers tuition-funded teaching.
- **Source code** is available under [PolyForm Noncommercial 1.0.0](LICENSES/PolyForm-Noncommercial-1.0.0.txt). You can study, modify and share it for permitted purposes. If you pass on any part of the code, include the [required credit line](NOTICE) and the licence text or its [official URL](https://polyformproject.org/licenses/noncommercial/1.0.0).
- **Commercial uses outside these permissions** require Steven Flynn’s prior written permission. For example, a company wishing to sell the educational materials as courseware should ask first.

**A note for universities.** PolyForm permits use of the software by educational institutions, public research organisations and certain other bodies regardless of funding or funding obligations. This can cover commercially sponsored work. That broader permission applies to the code only. Check the [formal terms for each part](LICENSE.md) before combining the code and figures in a commercial project. [Third-party components](THIRD_PARTY.md) keep their own licences.

### Giving credit

Here is a sample credit for a slide with an adapted figure.

> Adapted from *The Hopf fibration*, © 2026 Steven Flynn. [CC BY-NC 4.0](https://creativecommons.org/licenses/by-nc/4.0/). Colours and labels changed.

When sharing educational material, link to the original source where reasonably practicable, keep the relevant notices and describe any changes. For the full explorer, keep [NOTICE](NOTICE), [LICENSE.md](LICENSE.md), the [licence texts](LICENSES/) and the [third-party notices](THIRD_PARTY.md) with your copy.

For academic work, please cite the revision you used. [CITATION.cff](CITATION.cff) supplies the software citation metadata.

> Flynn, Steven. *The Hopf fibration*. Interactive software and educational materials. <https://stevenpatrickflynn.github.io/hopf-fibration/>

## Get started

**To use the explorer offline**, download and extract the complete folder, then open [index.html](index.html) in a browser with WebGL enabled. Keep the folders together. The introduction, controls, formulas and fonts work without an internet connection. Links to further reading open external sites.

If your browser restricts local files, you can serve the folder on your computer. With Python 3 installed, open a terminal in the folder and run

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Visit [the local home page](http://127.0.0.1:8000/). Stop the server with **Ctrl+C**.

On the home page, move **Equatorial fibres** down to two. Select **Open explorer** to turn the same pair of circles in space. **Watch intro** also keeps your choice for when you enter the explorer. Move the pointer over a pin on the small sphere to highlight its fibre. Drag either view to rotate it, or select it with **Tab** and use the arrow keys. Drag a labelled pole to tilt its set.

Under **Why one circle looks straight**, select **Try it** to start with one pin. Move **Latitude** towards −90° and follow the pin to the south pole as its circle grows.

Try increasing **Number of pins** in Set 1. Tick **Show arc** and move **Arc end** to half a turn. Watch the two boundary circles as you bring the endpoints back together. **Full circle** restores the complete surface.

To compare two families, enable **Set 2**, then drag its pole on the base sphere. Each set has its own playback direction. Filled pins belong to the selected interval. Hollow pins mark positions outside it. The surface still appears if you set the number of pins to zero.

## Reading the picture

The small sphere is the unit sphere $S^2$. The circles live in $S^3$ inside $\mathbb C^2$. The convention here is

$$h(z_1,z_2)=\left(2\operatorname{Re}(z_1\overline{z_2}),2\operatorname{Im}(z_1\overline{z_2}),|z_1|^2-|z_2|^2\right).$$

Multiplying both coordinates by the same phase leaves the image fixed. A full turn traces one fibre. Above the equator the two coordinates have equal modulus, so the fibres fill the Clifford torus.

The large view projects from one point of the three-sphere. The fibre through that point appears as a line. In the default projection this is the fibre over the south pole. A line or an arc fading near the edge of the view does not mean the fibre ends there.

## Site files

- [index.html](index.html) is the entry point for GitHub Pages. The site uses relative paths so it can also be served from a subdirectory.
- [shared/](shared/) contains the geometry, rendering, styles, interaction and introduction. [viewer.js](shared/viewer.js) owns the cameras and animation loop.
- [The explorer](fibration/hopf-fibration.html) uses the same page for the introduction and the interactive view. The home page passes the chosen fibre count in the URL.

## Credits and further reading

Created by Steven Flynn.

- Niles Johnson’s [visualisation of the Hopf fibration](https://nilesjohnson.net/hopf.html) and [production notes](https://nilesjohnson.net/hopf-production.html) inspired the adjustable families of base circles and arcs.
- [Chang, Markina and Vasil’ev](https://arxiv.org/abs/1009.4789) give the geodesic convention used in the optional geometry code. [Bauer](https://arxiv.org/abs/math/0209127) discusses the horizontal operator used in the Reeb calculation.
- The explorer includes local copies of Three.js, OrbitControls, MathJax and IBM Plex. See [third-party notices](THIRD_PARTY.md) for sources and licences.
