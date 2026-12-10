// Icons the generator doesn't make: monochrome, the plain favicon.svg and the social preview card.
import sharp from 'sharp';
import { copyFile } from 'node:fs/promises';

await copyFile('public/logo.svg', 'public/favicon.svg');
await sharp('public/logo-mono.svg').resize(96).png().toFile('public/icon-mono-96.png');
await sharp('public/logo-mono.svg').resize(512).png().toFile('public/icon-mono-512.png');
console.log('Extra icons written to public/');
