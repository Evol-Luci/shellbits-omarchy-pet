import { buyEgg, buyHatBox, setBuddyHat } from '../../buddy/shop.js';
import { platform } from '../../platform/index.js';
const { enableFocus, disableFocus } = platform;
export function handleStoreRoutes(url, _req, res, ctx) {
    if (url.pathname === '/shop') {
        const nextState = !ctx.showShop;
        nextState ? enableFocus() : disableFocus();
        ctx.setAppState({ showShop: nextState, showMenu: false, showWardrobe: false });
        res.writeHead(200);
        res.end('Shop toggled\n');
        return true;
    }
    if (url.pathname === '/wardrobe') {
        const nextState = !ctx.showWardrobe;
        nextState ? enableFocus() : disableFocus();
        ctx.setAppState({ showWardrobe: nextState, showMenu: false, showShop: false });
        res.writeHead(200);
        res.end('Wardrobe toggled\n');
        return true;
    }
    if (url.pathname === '/set-hat') {
        const hat = url.searchParams.get('hat');
        if (hat) {
            const msg = setBuddyHat(hat);
            disableFocus();
            ctx.setAppState({ companionReaction: msg, companionIsProactive: false, showWardrobe: false });
            res.writeHead(200);
            res.end((msg || '') + '\n');
        }
        else {
            res.writeHead(400);
            res.end('Missing hat\n');
        }
        return true;
    }
    if (url.pathname === '/buy-hat') {
        const result = buyHatBox();
        if (result.success) {
            disableFocus();
            ctx.setAppState({ companionReaction: result.msg, companionIsProactive: false, showShop: false });
            res.writeHead(200);
            res.end(result.msg + '\n');
        }
        else {
            res.writeHead(200);
            res.end(result.msg + '\n');
        }
        return true;
    }
    if (url.pathname === '/buy-egg') {
        const type = url.searchParams.get('type') || 'mystery';
        const result = buyEgg(type);
        if (result.success) {
            if (type === 'arcade-pack' || type === 'golden-ram') {
                ctx.setAppState({ showShop: false });
                res.writeHead(200);
                res.end(result.msg + '\n');
            }
            else {
                ctx.setAppState({ isHatching: true, pendingHatchType: type, showShop: false });
                res.writeHead(200);
                res.end('Egg purchased!\n');
            }
        }
        else {
            res.writeHead(200);
            res.end(result.msg + '\n');
        }
        return true;
    }
    return false;
}
