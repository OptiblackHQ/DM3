/* jshint node: true, unused: false */
const puppeteer = require('puppeteer');


test('UI should load all header, nav, messages, config, & cohorts', async () => {
	const browser = await puppeteer.launch({
		headless: true
	});

	const page = await browser.newPage();
	await page.goto('http://localhost:3000');
	 
	
	let allElements = await page.evaluate((html)=>{
		let header = document.querySelector('dm-header');
		let nav = document.querySelector('dm-nav');
		let messages = document.querySelector('dm-messages');
		let config = document.querySelector('dm-global-config');
		let cohorts = document.querySelector('dm-cohorts');
		return Boolean(header && nav && messages && config && cohorts);
	});

	await browser.close();
	
	expect(allElements).toBe(true);
	

});


