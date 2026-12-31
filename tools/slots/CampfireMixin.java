package whiteout.slots;

import com.github.wolfiewaffle.hardcore_torches.blockentity.HardcoreCampfireBlockEntity;
import com.github.wolfiewaffle.hardcore_torches.config.Config;
import net.minecraft.core.BlockPos;
import net.minecraft.world.level.Level;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import whiteout.CampFuel;

@Mixin(value = HardcoreCampfireBlockEntity.class, remap = false)
abstract class CampfireMixin {
    // Hardcore Torches credits one item then discards the entire ItemEntity.
    // Charge only for complete portions and sync the remaining stack in place.
    @Inject(method = "takeFuelItems", at = @At("HEAD"), cancellable = true)
    private static void whiteout$takeFuel(Level level, BlockPos pos, HardcoreCampfireBlockEntity fire, CallbackInfo callback) {
        callback.cancel();
        int limit = Config.campfireMaxFuel.get();
        if (fire.getFuel() >= limit) return;
        for (var drop : HardcoreCampfireBlockEntity.getItemsAtAndAbove(level, pos)) {
            var stack = drop.m_32055_();
            int ticks = CampFuel.ticks(stack);
            if (ticks <= 0) continue;
            int count = stack.m_41613_();
            int used = Math.min(count, (limit - fire.getFuel()) / ticks);
            if (used <= 0) continue;
            fire.setFuel(fire.getFuel() + used * ticks);
            fire.m_6596_();
            if (used == count) drop.m_6074_();
            else drop.m_32045_(stack.m_255036_(count - used));
        }
    }
}
