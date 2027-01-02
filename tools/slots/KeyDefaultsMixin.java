package whiteout.slots;

import com.mojang.blaze3d.platform.InputConstants;
import java.io.IOException;
import java.io.InputStream;
import java.util.Map;
import java.util.Properties;
import net.minecraft.client.KeyMapping;
import net.minecraftforge.client.settings.KeyModifier;
import org.spongepowered.asm.mixin.*;
import org.spongepowered.asm.mixin.injection.At;
import org.spongepowered.asm.mixin.injection.Inject;
import org.spongepowered.asm.mixin.injection.callback.CallbackInfo;
import whiteout.RoleSkins;

// Refresh the Reset buttons when Forge rebuilds its lookup after loading options.
// Never write the current key here. The player can rebind or clear it.
// Forge's modifier is separate from the key (e.g. Alt+R for unloading).
@Mixin(value = KeyMapping.class, remap = false)
abstract class KeyDefaultsMixin {
    @Shadow @Final private static Map<String, KeyMapping> f_90809_;
    @Shadow @Final @Mutable private InputConstants.Key f_90814_;
    @Shadow private KeyModifier keyModifierDefault;
    @Unique private static final Properties whiteout$bindings = new Properties();
    static {
        try (InputStream in = RoleSkins.class.getResourceAsStream("/whiteout-keys.properties")) {
            whiteout$bindings.load(in);
        } catch (IOException e) {
            throw new ExceptionInInitializerError(e);
        }
    }

    @Inject(method = "m_90854_", at = @At("HEAD"))
    private static void whiteout$defaults(CallbackInfo ci) {
        for (String id : whiteout$bindings.stringPropertyNames()) {
            KeyDefaultsMixin mapping = (KeyDefaultsMixin)(Object)f_90809_.get(id);
            if (mapping == null) continue;
            mapping.f_90814_ = InputConstants.m_84851_(whiteout$bindings.getProperty(id));
            mapping.keyModifierDefault = KeyModifier.NONE;
        }
    }
}
