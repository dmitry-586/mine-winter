package whiteout.slots;

import net.minecraft.world.entity.Entity;
import net.minecraft.world.level.block.PowderSnowBlock;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

// Use exactly the leather boot collision rule, including crouching to descend.
@Mixin(value = PowderSnowBlock.class, remap = false)
abstract class PowderSnowMixin {
    @Inject(method = "m_154255_", at = @At("HEAD"), cancellable = true)
    private static void whiteout$skis(Entity entity, CallbackInfoReturnable<Boolean> callback) {
        if (entity.m_19880_().contains("WhiteoutSkis")) callback.setReturnValue(true);
    }
}
