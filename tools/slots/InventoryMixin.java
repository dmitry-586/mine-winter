package whiteout.slots;

import java.util.List;
import nuparu.tinyinv.world.inventory.FakeSlot;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

// TinyInv replaces unavailable slots with placeholders. JEI validates each slot on
// every recipe preview and rejects the entire transfer on the first placeholder.
@Mixin(targets = "mezz.jei.library.transfer.BasicRecipeTransferInfo", remap = false)
abstract class InventoryMixin {
    @Inject(method = "getInventorySlots", at = @At("RETURN"))
    private void whiteout$skipUnavailable(CallbackInfoReturnable<List<?>> result) {
        result.getReturnValue().removeIf(FakeSlot.class::isInstance);
    }
}
