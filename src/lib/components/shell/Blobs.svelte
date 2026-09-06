<!-- Required blob layer behind the glass surfaces (spec §6). Hidden by the light/fantasy themes. -->
<div class="blobs" aria-hidden="true">
	<div class="blob b1"></div>
	<div class="blob b2"></div>
	<div class="blob b3"></div>
</div>

<style>
	.blobs {
		position: fixed;
		inset: 0;
		overflow: hidden;
		pointer-events: none;
		z-index: 0;
	}
	.blob {
		position: absolute;
		border-radius: 50%;
	}
	.b1 {
		width: 760px;
		height: 760px;
		left: -180px;
		top: -260px;
		background: radial-gradient(circle at 50% 50%, oklch(0.62 0.19 290 / 0.55), transparent 65%);
		filter: blur(30px);
	}
	.b2 {
		width: 680px;
		height: 680px;
		right: -160px;
		top: -180px;
		background: radial-gradient(circle at 50% 50%, oklch(0.66 0.14 195 / 0.4), transparent 66%);
		filter: blur(34px);
	}
	.b3 {
		width: 900px;
		height: 520px;
		left: 340px;
		bottom: -280px;
		background: radial-gradient(circle at 50% 50%, oklch(0.58 0.16 320 / 0.38), transparent 68%);
		filter: blur(40px);
	}
	:global([data-theme='light']) .blobs,
	:global([data-theme='fantasy']) .blobs {
		display: none;
	}
</style>
