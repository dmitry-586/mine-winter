package whiteout.slots;

import net.minecraft.world.entity.Entity;
import net.minecraft.world.entity.monster.Monster;
import net.minecraft.world.level.ClipContext;
import net.minecraft.world.phys.BlockHitResult;
import net.minecraft.world.phys.Vec3;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Shadow;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Coerce;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.Redirect;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(targets = "com.capshield.entity.ThrownShieldEntity", remap = false)
abstract class GuardShieldMixin {
    @Shadow private boolean phasing;
    @Shadow public abstract boolean isReturning();
    @Unique public boolean winterReturnHit;
    @Unique public boolean winterHit;
    @Unique public int winterOrbit;

    // Filter before CapShield applies knockback and increments the hit count.
    @Inject(method = "canHitTarget", at = @At("HEAD"), cancellable = true)
    private void whiteout$targets(Entity target, CallbackInfoReturnable<Boolean> ci) {
        if (!(target instanceof Monster) || phasing || (isReturning() ? !winterReturnHit : winterHit))
            ci.setReturnValue(false);
    }

    // The shield can bounce off a window, but must never break camp fixtures,
    // cut crops or harvest someone else's garden.
    @Redirect(method = "move", at = @At(value = "INVOKE",
        target = "Lcom/capshield/block/ShieldBlockInteractionManager;sweep(Lcom/capshield/entity/ThrownShieldEntity;Lnet/minecraft/world/phys/Vec3;Lnet/minecraft/world/phys/Vec3;)Lnet/minecraft/world/phys/BlockHitResult;"))
    private BlockHitResult whiteout$collide(@Coerce Entity shield, Vec3 from, Vec3 to) {
        return shield.m_9236_().m_45547_(new ClipContext(from, to, ClipContext.Block.COLLIDER, ClipContext.Fluid.NONE, shield));
    }

    // During the circle the server steers the original entity. A missing
    // controller automatically releases it back to CapShield's return logic.
    @Inject(method = "tickOutbound", at = @At("HEAD"), cancellable = true)
    private void whiteout$orbit(CallbackInfo ci) {
        if (winterOrbit > 0) {
            winterOrbit--;
            ci.cancel();
        }
    }
}
