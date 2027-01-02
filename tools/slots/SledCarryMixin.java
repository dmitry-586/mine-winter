package whiteout.slots;

import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.EntityType;
import net.minecraft.world.entity.player.Player;
import net.minecraft.world.level.Level;
import org.spongepowered.asm.mixin.Mixin;

import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(targets = "net.mehvahdjukaar.snowyspirit.common.entity.SledEntity", remap = false)
abstract class SledCarryMixin extends Entity {
    protected SledCarryMixin(EntityType<?> type, Level level) {
        super(type, level);
    }

    @Shadow public abstract boolean hasPuller();
    @Shadow public abstract void disconnectPuller();

    @Inject(method = "tryConnectingPuller", at = @At("HEAD"), cancellable = true)
    private void whiteout$noHarness(Entity animal, CallbackInfoReturnable<Boolean> callback) {
        callback.setReturnValue(false);
    }

    // Release animals from sleds saved before the harness was retired.
    @Inject(method = "m_8119_", at = @At("TAIL"))
    private void whiteout$release(CallbackInfo callback) {
        if (!m_9236_().f_46443_ && hasPuller()) disconnectPuller();
    }

    // Vanilla seats passengers at 75% of the carrier's height, inside the head.
    @Override public double m_6049_() {
        return m_20202_() instanceof Player carrier
                ? carrier.m_20206_() - carrier.m_6048_() + .03
                : super.m_6049_();
    }
}
