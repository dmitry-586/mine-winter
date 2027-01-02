package whiteout.slots;

import net.minecraft.core.BlockPos;
import net.minecraft.core.Direction;
import net.minecraft.world.level.LevelAccessor;
import net.minecraft.world.level.block.Block;
import net.minecraft.world.level.block.state.BlockState;
import net.minecraft.world.level.block.state.StateDefinition;
import net.minecraft.world.level.block.state.properties.IntegerProperty;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.Unique;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfoReturnable;

@Mixin(targets = "com.momosoftworks.coldsweat.common.block.SmokestackBlock", remap = false)
abstract class ChimneyMixin {
    // Cold Sweat stores all turns as "bend". Keep the two open ends for rendering.
    @Unique private static final IntegerProperty whiteout$elbow = IntegerProperty.m_61631_("elbow", 0, 12);

    @Inject(method = "m_7926_", at = @At("TAIL"))
    private void whiteout$addElbow(StateDefinition.Builder<Block, BlockState> builder, CallbackInfo callback) {
        builder.m_61104_(whiteout$elbow);
    }

    @Inject(method = "calculateConnections", at = @At("RETURN"), cancellable = true)
    private void whiteout$connect(BlockState state, BlockPos pos, LevelAccessor level,
                                   CallbackInfoReturnable<BlockState> callback) {
        int mask = 0;
        for (Direction side : Direction.values()) {
            var next = pos.m_121945_(side);
            if (level.m_46805_(next) && level.m_8055_(next).m_60734_() == state.m_60734_())
                mask |= 1 << side.ordinal();
        }
        // Direction order: down, up, north, south, west, east.
        int elbow = switch (mask) {
            case 6 -> 1; case 34 -> 2; case 10 -> 3; case 18 -> 4;
            case 9 -> 5; case 17 -> 6; case 5 -> 7; case 33 -> 8;
            case 36 -> 9; case 40 -> 10; case 24 -> 11; case 20 -> 12;
            default -> 0;
        };
        callback.setReturnValue(callback.getReturnValue().m_61124_(whiteout$elbow, elbow));
    }
}
