package whiteout.slots;

import net.minecraft.world.level.block.DoorBlock;
import net.minecraft.world.level.block.TrapDoorBlock;
import net.minecraftforge.event.entity.player.PlayerInteractEvent.RightClickBlock;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;

// Exhausted treats every collision shape at the player's feet as a seat.
// Under a two-block lintel that lifts the rider's head into the ceiling.
// Skip only the seating handler. Vanilla and modded doors handle the click.
@Mixin(targets = "com.fireblaze.exhausted.ModEvents", remap = false)
abstract class DoorMixin {
    @Inject(method = "onRightClickBlock", at = @At("HEAD"), cancellable = true)
    private static void whiteout$skipDoors(RightClickBlock event, CallbackInfo callback) {
        var block = event.getLevel().m_8055_(event.getPos()).m_60734_();
        if (block instanceof DoorBlock || block instanceof TrapDoorBlock) callback.cancel();
    }
}
