package whiteout.slots;

import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

// The pack has no gun bench. Its JEI plugin would dereference absent attachments.
@Mixin(targets = "com.tacz.guns.compat.jei.GunModPlugin", remap = false)
abstract class RifleCatalogMixin {
    @Inject(method = {"registerCategories", "registerRecipes", "registerRecipeCatalysts", "registerRecipeTransferHandlers"},
            at = @At("HEAD"), cancellable = true)
    private void skipBenches(CallbackInfo ci) {
        ci.cancel();
    }
}
