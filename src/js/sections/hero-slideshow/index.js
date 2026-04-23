// Create a class for the element
class HeroSlideshow extends HTMLElement {
  connectedCallback() {
    console.log("Custom element added to page.");
  }
}

if (!customElements.get("hero-slideshow")) {
  customElements.define("hero-slideshow", HeroSlideshow);
}