
const style = document.createElement('style');
style.innerHTML = `
u2-carouselnav {
	display:flex;
	justify-content:center;
	margin:.5rem;
	gap:.5rem;
}
u2-carouselnav > * {
	width:1.2rem;
	height:1.2rem;
	border-radius:99rem;
	background-color:#0003;
	cursor:pointer;

	display:flex;
	font-size:.5rem;
	padding-block-end:.035rem;
	color:transparent;
	justify-content:center;
	align-items:center;
	opacity:.3;
}
u2-carouselnav > :hover {
	opacity:.6;
}
u2-carouselnav > .-active {
	opacity:1;
}
`
document.head.prepend(style);

function refSlideshows(el) {
	const grp = el.getAttribute('sync-group');
	return grp
		? document.querySelectorAll('u2-carousel[sync-group="'+grp+'"]')
		: [el.parentNode.querySelector('u2-carousel')];
}

export default class U2CarouselNav extends HTMLElement {
	connectedCallback() {
		customElements.whenDefined('u2-carousel').then(()=>{
			if (!this.isConnected) return; // removed meanwhile
			const SS = refSlideshows(this)[0];
			if (!SS) return console.warn('u2-carouselnav: no related u2-carousel', this);

			const items = SS._items();

			if (items.length < 2) this.style.display = 'none';

			items.forEach((item, index)=>{
				const button = document.createElement('span');
				button.addEventListener('click',()=>SS.slideTo(index));
				button.innerHTML = index+1;
				this.append(button);
			});
			SS.addEventListener('u2-carousel.slide', e=>{
				Array.from(this.children).forEach((button, index)=>{
					button.classList.toggle('-active', e.detail.index === index);
				});
			});
		})
	}
}
customElements.get('u2-carouselnav') || customElements.define('u2-carouselnav', U2CarouselNav)
