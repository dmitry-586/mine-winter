package whiteout.slots;

import com.huaxiaosheng.spapacks.animation.PlayerAnimation;
import org.spongepowered.asm.mixin.Mixin;
import org.spongepowered.asm.mixin.gen.Accessor;

@Mixin(value = PlayerAnimation.class, remap = false)
public interface RigAccess {
    @Accessor("extra")
    PlayerAnimation.Extra whiteout$extra();
}
